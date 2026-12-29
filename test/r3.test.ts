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
beforeAll(initialize);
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
        Object.values(balances(h)).reduce((a, b) => a + b) +
          (worker === "Outside" ? m : 0),
      ).toBe(publicView(h).pool);
    }
  }
});
