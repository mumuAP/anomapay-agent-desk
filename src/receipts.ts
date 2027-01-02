import type { Job } from "./ledger";
import { verifyNote } from "./note";
import { checkAmount } from "./ledger";
import { cmpAmount, parseAmount, sumAmounts, unitsOf } from "./amount";

const format = "AgentDesk/local-receipt/Ed25519/v1";
const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
function bytes(s: string, length: number) {
  if (
    typeof s !== "string" ||
    s.length !== 2 * length ||
    !/^[0-9a-f]+$/.test(s)
  )
    throw Error("Invalid encoding");
  return Uint8Array.from(s.match(/../g)!, (h) => parseInt(h, 16));
}
type Claim =
  | { kind: "total"; count: number; total: number | string }
  | { kind: "minimum"; minimum: 20 };
export async function issueKey() {
  const pair = (await crypto.subtle.generateKey("Ed25519", false, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const publicKey = hex(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { publicKey, privateKey: pair.privateKey };
}
export type Issuer = Awaited<ReturnType<typeof issueKey>>;
async function sign(key: Issuer, claim: Claim) {
  const body = {
    format,
    unit: "demo USDT",
    id: crypto.randomUUID(),
    issuer: key.publicKey,
    claim,
  };
  const signature = hex(
    await crypto.subtle.sign(
      "Ed25519",
      key.privateKey,
      enc.encode(JSON.stringify(body)),
    ),
  );
  return JSON.stringify({ ...body, signature }, null, 2);
}
export async function totalReceipt(key: Issuer, items: Job[]) {
  if (!items.length) throw Error("No payments");
  items.forEach((i) => checkAmount(i.amount));
  const total = sumAmounts(items.map((j) => j.amount));
  return sign(key, {
    kind: "total",
    count: items.length,
    total: total.includes(".") ? total : Number(total),
  });
}
export async function minimumReceipt(key: Issuer, item: Job) {
  checkAmount(item.amount);
  if (cmpAmount(item.amount, 20) < 0) throw Error("Below minimum");
  return sign(key, { kind: "minimum", minimum: 20 });
}
export async function verifyReceipt(raw: string) {
  try {
    if (raw.length > 8192) return null;
    if (JSON.parse(raw).version === 2) return verifyNote(raw);
    const { issuer, id, claim, signature } = JSON.parse(raw);
    if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) return null;
    let safe: Claim;
    if (
      claim.kind === "total" &&
      Number.isSafeInteger(claim.count) &&
      claim.count > 0 &&
      validTotal(claim.total)
    )
      safe = { kind: "total", count: claim.count, total: claim.total };
    else if (claim.kind === "minimum" && claim.minimum === 20)
      safe = { kind: "minimum", minimum: 20 };
    else return null;
    const body = { format, unit: "demo USDT", id, issuer, claim: safe };
    // Reject extra/duplicate keys and alternate encodings, including unsigned fields.
    if (raw !== JSON.stringify({ ...body, signature }, null, 2)) return null;
    const key = await crypto.subtle.importKey(
      "raw",
      bytes(issuer, 32),
      "Ed25519",
      false,
      ["verify"],
    );
    if (
      !(await crypto.subtle.verify(
        "Ed25519",
        key,
        bytes(signature, 64),
        enc.encode(JSON.stringify(body)),
      ))
    )
      return null;
    return { issuer: issuer as string, claim: safe };
  } catch {
    return null;
  }
}
function validTotal(total: unknown) {
  try {
    const amount = parseAmount(total);
    return unitsOf(amount) > 0n;
  } catch {
    return false;
  }
}
export function tamper(raw: string) {
  const i = raw.indexOf('"signature": "');
  const offset = i < 0 ? 0 : i + 14;
  return (
    raw.slice(0, offset) +
    (raw[offset] === "a" ? "b" : "a") +
    raw.slice(offset + 1)
  );
}
