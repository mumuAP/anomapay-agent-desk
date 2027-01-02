import * as sdk from "@anomaorg/anoma-app-sdk";
import {
  agents,
  exactBalances,
  type Agent,
  type Entry,
  type Action,
  type Job,
  type Worker,
} from "./ledger";

import { parseAmount } from "./amount";
import { config, token, units } from "./config";
const vk = config.transferLogicVerifyingKey;
const addr = (n: number): `0x${string}` =>
  `0x${n.toString(16).padStart(40, "0")}`;
export const wallet = (a: Agent) => addr(0xa001 + agents.indexOf(a));
const { forwarderAddress } = config;
let logic: sdk.TransferLogic;
export async function initialize() {
  await sdk.initSdk();
  logic = await sdk.TransferLogic.init(vk);
}
export function identity() {
  const keys = sdk.createUserKeyring();
  return { keys, address: sdk.getPayAddressFromKeyring(keys) };
}
export function identities() {
  return Object.fromEntries(agents.map((a) => [a, identity()])) as Record<
    Agent,
    ReturnType<typeof identity>
  >;
}
export type Team = ReturnType<typeof identities>;
export type Result = {
  owner: Agent;
  entry: Entry;
  ms: number;
  signed: boolean;
  unwrap: boolean;
  json: string;
  outputs: sdk.EncodedResource[];
  notes: Record<Agent, sdk.AppResource[]>;
};
export type Request =
  | { kind: "Shield"; amount: string | number }
  | { kind: "Payout"; jobs: Job[]; sender?: Agent }
  | { kind: "Withdraw"; worker: Worker; amount: string | number };

// SDK Parameters include a secret nullifier key. Drop it before any UI, state or export.
function inspectable(parameters: sdk.Parameters) {
  return JSON.stringify(
    {
      resources: parameters.resources.map((item) =>
        "consumed" in item
          ? {
              consumed: {
                resource: item.consumed.resource,
                witnessData: item.consumed.witnessData,
              },
            }
          : item,
      ),
    },
    (k, v) => {
      if (/^(privateKey|storageKey|nk|nullifierKey|seed|keyring|ikm)$/i.test(k))
        throw Error("Unsafe payload field.");
      return typeof v === "bigint" ? String(v) : v;
    },
    2,
  );
}
export async function compile(
  team: Team,
  history: Result[],
  request: Request,
): Promise<Result> {
  const owner =
    request.kind === "Withdraw"
      ? request.worker
      : request.kind === "Payout"
        ? (request.sender ?? "Boss Agent")
        : "Boss Agent";
  const sender = team[owner].keys;
  const address = wallet(owner);
  const entry: Entry = {
    time: new Date().toISOString(),
    commitments: [],
    nullifiers: [],
    ...toAction(request, address),
  };
  const expected = exactBalances([...history.map((r) => r.entry), entry]);
  if (entry.kind === "Payout") {
    for (const p of entry.payments) {
      const to = agents.includes(p.worker as Agent)
        ? team[p.worker as Agent]
        : undefined;
      if (!to) {
        if (
          !p.address ||
          !sdk.isValidPayAddress(p.address) ||
          agents.some((a) => team[a].address === p.address)
        )
          throw Error("Invalid worker Pay Address.");
        continue;
      }
      if (p.address && p.address !== to.address)
        throw Error("Invalid worker Pay Address.");
      p.address = to.address;
      if (
        !sdk.isValidPayAddress(to.address) ||
        sdk.getPayAddressFromKeyring(to.keys) !== to.address
      )
        throw Error("Invalid worker Pay Address.");
      p.encrypted = await sdk.aesEncrypt(
        to.keys.storageKey,
        "Completed: " +
          p.task +
          " · " +
          p.amount +
          " demo USDT credited to " +
          p.worker +
          ".",
      );
    }
  }
  const start = performance.now();
  const builder = new sdk.TransferBuilder(logic);
  const prior = history.at(-1)?.notes;
  let parameters: sdk.Parameters;
  if (entry.kind === "Shield") {
    const mint = logic.createMintResources({
      userAddress: address,
      forwarderAddress,
      token: token.address,
      quantity: units(entry.amount),
      keyring: sender,
    });
    parameters = builder.buildMintParameters(
      mint,
      { deadline: 0, nonce: "0", signature: "0x" + "11".repeat(65) },
      address,
      token.address,
      sender,
    );
  } else {
    parameters = spendDraft(team, history, entry)
      .withAuthorization(sender.authorityKeyPair.privateKey)
      .build();
  }
  const used = sdk.getConsumedResources(parameters);
  const created = sdk.getCreatedResources(parameters);
  const commitment = (r: sdk.AppResource | (typeof used)[number]["resource"]) =>
    sdk.Resource.decode(r).commitment().toHex();
  entry.commitments = created.map((c) => commitment(c.resource));
  entry.nullifiers = used.map((u) =>
    sdk.Resource.decode(u.resource)
      .nullifier(new sdk.NullifierKey(sender.nullifierKeyPair.nk))
      .toHex(),
  );
  const spent = new Set(used.map((u) => commitment(u.resource)));
  const notes = {} as Result["notes"];
  for (const a of agents) {
    const mine = sdk.getOwnedCreatedResources(
      created,
      team[a].keys.encryptionKeyPair.publicKey,
    );
    notes[a] = [
      ...(prior?.[a] ?? []).filter((n) => !spent.has(commitment(n))),
      ...mine.map((c) => ({
        ...c.resource,
        chainId: 56,
        network: "bsc",
        erc20TokenAddress: token.address,
        forwarder: forwarderAddress,
      })),
    ];
    if (
      notes[a].reduce((sum, r) => sum + BigInt(r.quantity), 0n) !== expected[a]
    )
      throw Error("Resource balance mismatch.");
  }
  if (entry.kind === "Payout") {
    for (const p of entry.payments) {
      const pub = sdk.decodePayAddress(p.address!);
      const found = sdk.getOwnedCreatedResources(
        created,
        pub.encryptionPublicKey,
      );
      if (!found.some((n) => n.resource.quantity === units(parseAmount(p.amount))))
        throw Error("Receiver output mismatch.");
    }
  }
  const signed = used.some(
    (u) =>
      !!u.witnessData.TokenTransferPersistent?.senderAuthorizationSignature,
  );
  const unwrap = created.some(
    (c) => !!c.witnessData.TokenTransferEphemeralUnwrap,
  );
  if (
    (entry.kind !== "Shield" && !signed) ||
    (entry.kind === "Withdraw" && !unwrap)
  )
    throw Error("Missing ARM witness.");
  return {
    owner,
    entry,
    notes,
    signed,
    unwrap,
    ms: performance.now() - start,
    outputs: created.map((c) => c.resource),
    json: inspectable(parameters),
  };
}
function toAction(r: Request, address: string): Action {
  if (r.kind === "Payout")
    return {
      kind: r.kind,
      sender: r.sender ?? "Boss Agent",
      payments: r.jobs.map(({ task, worker, amount, address }) => ({
        address,
        task,
        worker,
        amount: parseAmount(amount),
        encrypted: "",
      })),
    };
  return { ...r, amount: parseAmount(r.amount), address };
}

function spendDraft(
  team: Team,
  history: Result[],
  entry: Extract<Action, { kind: "Payout" | "Withdraw" }>,
) {
  const owner =
    entry.kind === "Withdraw" ? entry.worker : (entry.sender ?? "Boss Agent");
  const sender = team[owner].keys;
  const address = wallet(owner);
  const prior = history.at(-1)?.notes;
  const builder = new sdk.TransferBuilder(logic);
  const pub = sdk.extractUserPublicKeys(sender);

  const draft = new sdk.ParametersDraftResolver(
    builder,
    pub,
    sender.nullifierKeyPair.nk,
    config,
  );
  if (entry.kind === "Payout") {
    for (const p of entry.payments)
      draft.addReceiver({
        type: "AnomaAddress",
        userPublicKeys: sdk.decodePayAddress(
          p.address ?? team[p.worker as Agent].address,
        ),
        token,
        quantity: units(parseAmount(p.amount)),
      });
  } else
    draft.addReceiver({
      type: "EvmAddress",
      address,
      token,
      quantity: units(entry.amount),
    });

  return new sdk.PayloadBuilder(draft.build(prior?.[owner] ?? []));
}

// Build an unsigned draft only. Never return its witnesses or authorize a preview.
export function previewPayout(team: Team, history: Result[], jobs: Job[]) {
  const sender = team["Boss Agent"].keys;
  const draft = spendDraft(team, history, {
    kind: "Payout",
    payments: jobs.map((j) => ({
      ...j,
      amount: parseAmount(j.amount),
      encrypted: "",
    })),
  }).build();
  return {
    commitments: sdk
      .getCreatedResources(draft)
      .map((c) => sdk.Resource.decode(c.resource).commitment().toHex()),
    nullifiers: sdk
      .getConsumedResources(draft)
      .map((c) =>
        sdk.Resource.decode(c.resource)
          .nullifier(new sdk.NullifierKey(sender.nullifierKeyPair.nk))
          .toHex(),
      ),
  };
}
