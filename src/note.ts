import * as sdk from "@anomaorg/anoma-app-sdk";
import { parseAmount, unitsOf } from "./amount";
import { config, token, units, hex, unhex } from "./config";
import type { Team, Result } from "./arm";

export const envelope = {
  settlement: "local-simulation",
  txHash: null,
} as const;
const domain = "AgentDesk.Note.v2";
const encode = (data: unknown) =>
  new TextEncoder().encode(JSON.stringify(data));
export function signBody(body: unknown, key: sdk.UserKeyring, label: string) {
  return hex(
    sdk.AuthoritySigningKey.fromBytes(key.authorityKeyPair.privateKey)
      .sign(label, encode(body))
      .toBytes(),
  );
}
export function authentic(
  body: unknown,
  address: string,
  label: string,
  signature: string,
) {
  try {
    if (
      typeof signature !== "string" ||
      !/^[0-9a-f]{128}$/.test(signature) ||
      !sdk.isValidPayAddress(address)
    )
      return false;
    const signer = new sdk.AuthorityVerifyingKey(
      sdk.decodePayAddress(address).authorityPublicKey,
    );
    signer.verify(
      label,
      encode(body),
      sdk.AuthoritySignature.fromBytes(unhex(signature)),
    );
    return true;
  } catch {
    return false;
  }
}
const hash = async (input: string) =>
  hex(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input)),
    ),
  );
const leaf = (s: string) => hash("leaf:" + s);
const pair = (a: string, b: string) => hash("node:" + a + b);
async function branch(items: string[], index: number) {
  let level = await Promise.all(items.map(leaf));
  const path: string[] = [];
  while (level.length > 1) {
    path.push(level[index ^ 1] ?? level[index]);
    const next = [];
    for (let i = 0; i < level.length; i += 2)
      next.push(pair(level[i], level[i + 1] ?? level[i]));
    level = await Promise.all(next);
    index = Math.floor(index / 2);
  }
  return { root: level[0], path };
}
const b64 = (v: Uint8Array) => btoa(String.fromCharCode(...v));
function refs(recipient: string) {
  const pub = sdk.decodePayAddress(recipient);
  return {
    labelRef: b64(
      sdk.calculateLabelRef(config.forwarderAddress, token.address).toBytes(),
    ),
    valueRef: b64(
      sdk
        .calculateValueRefFromAuth(
          new sdk.AuthorityVerifyingKey(pub.authorityPublicKey),
          `0x${hex(pub.encryptionPublicKey)}`,
        )
        .toBytes(),
    ),
    nkCommitment: b64(pub.nullifierKeyCommitment),
    logicRef: b64(unhex(config.transferLogicVerifyingKey)),
  };
}
export async function noteReceipt(team: Team, result: Result, payment: number) {
  const e = result.entry;
  if (e.kind !== "Payout") throw Error("Payout required");
  const p = e.payments[payment],
    recipient = p.address!,
    expected = refs(recipient);
  const index = result.outputs.findIndex(
    (r) =>
      r.valueRef === expected.valueRef &&
      r.quantity === units(parseAmount(p.amount)) &&
      r.nkCommitment === expected.nkCommitment,
  );
  if (index < 0) throw Error("Note missing");
  const note = {
    ...result.outputs[index],
    quantity: String(units(parseAmount(p.amount))),
  };
  const body = {
    ...envelope,
    version: 2,
    issuer: team[result.owner].address,
    recipient,
    token: token.address,
    amount: parseAmount(p.amount),
    note,
    commitment: e.commitments[index],
    index,
    count: e.commitments.length,
    ...(await branch(e.commitments, index)),
  };
  return JSON.stringify(
    { ...body, signature: signBody(body, team[result.owner].keys, domain) },
    null,
    2,
  );
}
function parseAmountSafe(amount: string) {
  try {
    return parseAmount(amount);
  } catch {
    return null;
  }
}
export async function verifyNote(raw: string) {
  try {
    if (raw.length > 8192) return null;
    const { signature, ...r } = JSON.parse(raw);
    if (
      r.version !== 2 ||
      r.txHash !== null ||
      r.settlement !== envelope.settlement ||
      r.token !== token.address ||
      !sdk.isValidPayAddress(r.recipient) ||
      !Number.isSafeInteger(r.index) ||
      !Number.isSafeInteger(r.count) ||
      r.index < 0 ||
      r.count < 1 ||
      // Fifty CSV recipients may also create one change output.
      r.count > 51 ||
      r.index >= r.count ||
      !Array.isArray(r.path) ||
      r.path.length !== Math.ceil(Math.log2(r.count)) ||
      typeof r.amount !== "string" ||
      parseAmountSafe(r.amount) === null
    )
      return null;
    if (
      raw !== JSON.stringify({ ...r, signature }, null, 2) ||
      !authentic(r, r.issuer, domain, signature)
    )
      return null;
    const expected = refs(r.recipient);
    if (
      Object.entries(expected).some(([k, v]) => r.note[k] !== v) ||
      r.note.isEphemeral !== false ||
      r.note.quantity !== String(unitsOf(parseAmount(r.amount)))
    )
      return null;
    for (const s of [r.note.nonce, r.note.randSeed])
      if (typeof s !== "string" || atob(s).length !== 32) return null;
    const tag = sdk.Resource.decode({
      ...r.note,
      quantity: BigInt(r.note.quantity),
    })
      .commitment()
      .toHex();
    if (tag !== r.commitment) return null;
    let digest = await leaf(tag),
      index = r.index,
      width = r.count;
    for (const sibling of r.path) {
      if (
        !/^[0-9a-f]{64}$/.test(sibling) ||
        ((index ^ 1) >= width && sibling !== digest)
      )
        return null;
      digest =
        index % 2 ? await pair(sibling, digest) : await pair(digest, sibling);
      index = Math.floor(index / 2);
      width = Math.ceil(width / 2);
    }
    if (digest !== r.root) return null;
    return {
      issuer: String(r.issuer),
      claim: {
        kind: "note" as const,
        amount: String(r.amount),
        recipient: String(r.recipient),
      },
    };
  } catch {
    return null;
  }
}
