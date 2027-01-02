import "./wasm-loader.mjs";
import { beforeAll, it, expect } from "vitest";
import {
  initialize,
  compile,
  identities,
  identity,
  type Result,
} from "../src/arm";
import {
  balances,
  privateView,
  publicView,
  initialGrant,
  type Entry,
} from "../src/ledger";
import { units } from "../src/config";
import { sumAmounts } from "../src/amount";
beforeAll(initialize);
import { noteReceipt, verifyNote, signBody } from "../src/note";
import { verifyReceipt } from "../src/receipts";
it("opens only one note and checks the ARM commitment, token, recipient, quantity and Merkle path independently", async () => {
  const { team, h, outside } = await fixture();
  const text = await noteReceipt(team, h[2], 0);
  expect((await verifyReceipt(text))?.claim.kind).toBe("note");
  expect(text.includes(team.Research.address)).toBe(false);
  expect(text).not.toMatch(
    /"(privateKey|nk|storageKey|nullifierKey|keyring|task|payments)"/,
  );
  const other = await noteReceipt(team, h[2], 1);
  expect((await verifyNote(other))?.claim.recipient).toBe(
    team.Research.address,
  );
  expect((await verifyNote(text))?.claim.recipient).toBe(outside);
  for (const field of [
    "amount",
    "recipient",
    "token",
    "path",
    "root",
    "commitment",
    "issuer",
    "signature",
  ]) {
    const r = JSON.parse(text);
    r[field] =
      field === "path"
        ? ["0".repeat(64), ...r.path.slice(1)]
        : field === "recipient"
          ? team.Summary.address
          : field === "amount"
            ? "17"
            : "bad";
    expect(await verifyNote(JSON.stringify(r, null, 2))).toBeNull();
    if (field === "signature") continue;
    delete r.signature;
    const signature = signBody(r, team["Boss Agent"].keys, "AgentDesk.Note.v2");
    expect(
      await verifyNote(JSON.stringify({ ...r, signature }, null, 2)),
    ).toBeNull();
  }
});
it("verifies the last recipient of a 50-row batch with separate change", async () => {
  const team = identities();
  const first = await compile(team, [], { kind: "Shield", amount: 60 });
  const jobs = Array.from({ length: 50 }, (_, n) => ({
    worker: "Studio " + n,
    address: identity().address,
    amount: 1,
    task: "Report",
  }));
  const paid = await compile(team, [first], { kind: "Payout", jobs });
  expect(paid.entry.commitments).toHaveLength(51);
  const receipt = await noteReceipt(team, paid, 49);
  expect((await verifyReceipt(receipt))?.claim).toMatchObject({
    recipient: jobs[49].address,
    amount: "1",
  });
});
export async function fixture() {
  const team = identities(),
    h: Result[] = [];
  for (const amount of [13, 17])
    h.push(await compile(team, h, { kind: "Shield", amount }));
  const outside = identity().address;
  const jobs = [
    { worker: "Freelancer", address: outside, amount: 16, task: "Copy" },
    { worker: "Research", amount: 10, task: "Study" },
  ];
  h.push(await compile(team, h, { kind: "Payout", jobs }));
  return { h, team, outside };
}
it("combines minted notes and pays a public address without its keyring", async () => {
  const { h, team, outside } = await fixture();
  expect(h[2].entry.nullifiers.length).toBe(2);
  expect(h[2].notes["Boss Agent"][0].quantity).toBe(units(4));
  const forward = await compile(team, h, {
    kind: "Payout",
    sender: "Research",
    jobs: [{ worker: "Summary", amount: 9, task: "Brief" }],
  });
  expect(forward.notes.Summary[0].quantity).toBe(units(9));
  expect(
    privateView(
      [...h, forward].map((r) => r.entry),
      "Boss Agent",
      initialGrant,
    ).items,
  ).toHaveLength(2);
  for (const [address, amount, reason] of [
    [outside, 6, /Insufficient/],
    ["bad", 1, /Invalid/],
  ] as const)
    await expect(
      compile(team, h, {
        kind: "Payout",
        jobs: [{ worker: "Other", amount, task: "Write", address }],
      }),
    ).rejects.toThrow(reason);
});
it("conserves value across 150 randomized top-ups, forwards and external notes", () => {
  const edge = { time: "test", commitments: [], nullifiers: [] };
  for (let i = 0; i < 150; i++) {
    const n = 1 + Math.floor(Math.random() * 100),
      m = 1 + Math.floor(Math.random() * n);
    const h: Entry[] = [];
    for (const amount of [n, m])
      h.push({ ...edge, kind: "Shield", amount, address: "synthetic" });
    for (const [sender, worker, amount] of [
      ["Boss Agent", "Research", n],
      ["Research", "Outside", m],
    ] as const) {
      h.push({
        ...edge,
        kind: "Payout",
        sender,
        payments: [{ worker, task: "test", amount, encrypted: "" }],
      });
      expect(
        sumAmounts([
          ...Object.values(balances(h)),
          worker === "Outside" ? m : 0,
        ]),
      ).toBe(publicView(h).pool);
    }
  }
});
