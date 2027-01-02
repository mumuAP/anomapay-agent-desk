import {
  applyLimits,
  charge,
  editLimits,
  loadLimits,
  storageKey,
} from "../src/limits";
import "./wasm-loader.mjs";
import { beforeAll, it, expect } from "vitest";
import { initialize, identities, previewPayout } from "../src/arm";
import { defaultsFor, snapshot, assess, spentToday } from "../src/guardrails";
import { LocalArmAdapter, LiveAnomaPayAdapter } from "../src/settlement";
import { type Entry, type Job } from "../src/ledger";
beforeAll(initialize);
function example() {
  const team = identities(),
    policy = defaultsFor(team);
  const jobs: Job[] = [{ worker: "Research", amount: 30, task: "Test" }];
  const orders = snapshot(jobs, team);
  const edge = {
    time: new Date().toISOString(),
    commitments: [],
    nullifiers: [],
  };
  const entries: Entry[] = [
    { ...edge, kind: "Shield", address: "local", amount: 200 },
  ];
  return { team, policy, orders, entries, edge, jobs };
}
it("uses inclusive cap and exclusive approval threshold", () => {
  const { team, policy, orders, entries } = example();
  for (const [amount, state] of [
    [30, "ready"],
    [31, "review"],
    [50, "review"],
    [51, "blocked"],
  ] as const)
    expect(
      assess(policy, [{ ...orders[0], amount }], team, entries).state,
    ).toBe(state);
});
it("enforces the daily limit across workers, ignores withdrawals and rolls at UTC midnight", () => {
  const { team, policy, orders, entries, edge } = example();
  const time = "2026-12-18T23:59:59Z";
  entries.push(
    {
      ...edge,
      time,
      kind: "Payout",
      payments: [{ ...orders[0], encrypted: "", amount: 70 }],
    },
    {
      ...edge,
      time,
      kind: "Withdraw",
      address: "demo",
      worker: "Research",
      amount: 10,
    },
  );
  expect(spentToday(entries, new Date(time))).toBe("70");
  expect(assess(policy, orders, team, entries, new Date(time)).reason).toMatch(
    /Split/,
  );
  // Isolate the daily cap from the independent 60-second review window.
  policy.threshold = 100;
  expect(assess(policy, orders, team, entries, new Date(time)).state).toBe(
    "ready",
  );
  const batch = [
    ...orders,
    {
      ...orders[0],
      amount: 1,
      worker: "Summary" as const,
      address: team.Summary.address,
    },
  ];
  expect(assess(policy, batch, team, entries, new Date(time)).reason).toMatch(
    /Daily/,
  );
  expect(
    assess(policy, batch, team, entries, new Date("2026-12-19T00:00:00Z"))
      .state,
  ).toBe("ready");
});
it("blocks unlisted and substituted addresses, even for named workers", () => {
  const { team, policy, orders, entries } = example();
  expect(assess({ ...policy, allowed: [] }, orders, team, entries).state).toBe(
    "blocked",
  );
  expect(
    assess(
      policy,
      [{ ...orders[0], address: team.Summary.address }],
      team,
      entries,
    ).state,
  ).toBe("blocked");
});
it("rejects malformed settings, repeated workers and invalid jobs", () => {
  const { team, policy, orders, entries } = example();
  for (const cap of [NaN, -1, 1.25, Infinity])
    expect(assess({ ...policy, cap }, orders, team, entries).state).toBe(
      "blocked",
    );
  for (const o of [
    [],
    orders.concat(orders),
    [{ ...orders[0], amount: 0 }],
    [{ ...orders[0], task: " " }],
  ])
    expect(assess(policy, o, team, entries).state).toBe("blocked");
});
it("previews without spending, requires approval and rechecks paused, changed or revoked orders", async () => {
  const { team, policy, orders, jobs } = example(),
    local = new LocalArmAdapter();
  const h = [
    await local.settle(team, [], { kind: "Shield", amount: 100 }, policy),
  ];
  const p = { ...policy, threshold: 20 };
  const request = { kind: "Payout" as const, jobs };
  expect(previewPayout(team, h, jobs).commitments).toHaveLength(2);
  await expect(local.settle(team, h, request, p)).rejects.toThrow(/approval/);
  await expect(
    local.settle(team, h, request, { ...p, paused: true }, orders),
  ).rejects.toThrow(/pause/);
  await expect(
    local.settle(team, h, request, { ...p, allowed: [] }, orders),
  ).rejects.toThrow(/allowlist/);
  await expect(
    local.settle(team, h, request, p, [{ ...orders[0], amount: 20 }]),
  ).rejects.toThrow(/matches/);
  expect(h).toHaveLength(1);
  const res = await local.settle(team, h, request, p, orders);
  expect(res.signed).toBe(true);
  expect(res.entry.nullifiers).toHaveLength(1);
});
it("never falls back from live mode", async () => {
  const full = { backend: "demo", indexer: "demo", credentials: "demo" };
  for (const field of Object.keys(full))
    await expect(
      new LiveAnomaPayAdapter({ ...full, [field]: "" }).settle(),
    ).rejects.toThrow(/required/);
  await expect(new LiveAnomaPayAdapter().settle()).rejects.toThrow(/required/);
  await expect(new LiveAnomaPayAdapter(full).settle()).rejects.toThrow(
    /no verified/,
  );
});

it("restores daily spend and emergency pause on reload and resets only spend at UTC midnight", () => {
  const { team, orders, policy, entries, edge } = example();
  const db = new Map<string, string>();
  const store = {
    getItem: (k: string) => db.get(k) ?? null,
    setItem: (k: string, v: string) => {
      db.set(k, v);
    },
  };
  const now = new Date("2026-12-18T23:59:59Z");
  editLimits(store, { daily: 90 }, now);
  charge(store, 65, now);
  editLimits(store, { paused: true }, now);
  const saved = loadLimits(store, now);
  expect(JSON.parse(db.get(storageKey)!)).toEqual({
    day: "2026-12-18",
    total: "65",
    daily: "90",
    paused: true,
  });
  expect(
    assess(applyLimits(policy, saved), orders, team, entries, now).reason,
  ).toMatch(/pause/);
  expect(() => charge(store, 1, now)).toThrow();
  const resumed = editLimits(store, { paused: false }, now);
  expect(
    assess(applyLimits(policy, resumed), orders, team, entries, now).reason,
  ).toMatch(/Daily/);
  expect(
    spentToday(
      [
        {
          ...edge,
          time: now.toISOString(),
          kind: "Payout",
          payments: [{ ...orders[0], amount: 65, encrypted: "" }],
        },
      ],
      now,
      resumed,
    ),
  ).toBe("65");
  editLimits(store, { paused: true }, now);
  const tomorrow = new Date("2026-12-19T00:00:00Z");
  expect(loadLimits(store, tomorrow)).toEqual({
    day: "2026-12-19",
    total: "0",
    paused: true,
    daily: "90",
  });
  expect(loadLimits(store, tomorrow).total).toBe("0");
  editLimits(store, { paused: false }, tomorrow);
  expect(charge(store, 30, tomorrow).total).toBe("30");
});
