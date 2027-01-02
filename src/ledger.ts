import {
  cmpAmount,
  formatUnits,
  parseAmount,
  sumAmounts,
  unitsAllowZero,
  unitsOf,
  type Amount,
} from "./amount";

export const agents = [
  "Boss Agent",
  "Research",
  "Summary",
  "Translation",
] as const;
export const workers = ["Research", "Summary", "Translation"] as const;
export const roles = [...agents, "External Observer", "Auditor"] as const;
export type Agent = (typeof agents)[number];
export type Worker = (typeof workers)[number];
export type Role = (typeof roles)[number];
export type Job = {
  worker: string;
  task: string;
  amount: Amount | number;
  address?: string;
};
export type Payment = Job & { encrypted: string };
export type Action =
  | { kind: "Shield"; amount: Amount | number; address: string }
  | { kind: "Payout"; payments: Payment[]; sender?: Agent }
  | { kind: "Withdraw"; amount: Amount | number; address: string; worker: Worker };
export type Signals = {
  commitments: string[];
  nullifiers: string[];
  time: string;
};
export type Entry = Action & Signals;
export type Grant = { totals: boolean; items: number[] };
export const initialGrant: Grant = { totals: false, items: [] };

export function checkAmount(n: unknown) {
  parseAmount(n);
}
export function normalizeAmount(n: unknown): Amount {
  return parseAmount(n);
}
// Keep settlement arithmetic exact. Display strings are canonical decimals.
export function balances(entries: Entry[]) {
  const funds = exactBalances(entries);
  return Object.fromEntries(
    agents.map((a) => [a, formatUnits(funds[a])]),
  ) as Record<Agent, Amount>;
}
export function exactBalances(entries: Entry[]) {
  const funds: Record<Agent, bigint> = {
    "Boss Agent": 0n,
    Research: 0n,
    Summary: 0n,
    Translation: 0n,
  };
  for (const e of entries) {
    if (e.kind === "Payout") {
      if (!e.payments.length) throw Error("Select at least one worker.");
      for (const p of e.payments) {
        checkAmount(p.amount);
        if (!p.task.trim()) throw Error("Enter a task for each worker.");
        funds[e.sender ?? "Boss Agent"] -= unitsOf(p.amount);
        if (agents.includes(p.worker as Agent))
          funds[p.worker as Agent] += unitsOf(p.amount);
      }
    } else {
      checkAmount(e.amount);
      if (e.kind === "Shield") funds["Boss Agent"] += unitsOf(e.amount);
      else funds[e.worker] -= unitsOf(e.amount);
    }
    if (Object.values(funds).some((n) => n < 0))
      throw Error("Insufficient shielded balance.");
  }
  return funds;
}
export function publicView(entries: Entry[]) {
  let pool = 0n;
  const history = entries.map(({ time, commitments, nullifiers, ...e }) => {
    const signal = { time, commitments, nullifiers };
    if (e.kind === "Payout")
      return { ...signal, kind: "Shielded activity" as const };
    const amount = parseAmount(e.amount);
    pool += e.kind === "Shield" ? unitsOf(amount) : -unitsOf(amount);
    return { ...signal, kind: e.kind, address: e.address, amount };
  });
  return { pool: formatUnits(pool), history };
}
export function privateView(entries: Entry[], role: Role, grant: Grant) {
  const payments = entries.flatMap((e) =>
    e.kind === "Payout" && (!e.sender || e.sender === "Boss Agent")
      ? e.payments
      : [],
  );
  const details = payments.map(({ worker, amount, task }) => ({
    worker,
    amount: parseAmount(amount),
    task,
  }));
  if (role === "Auditor")
    return {
      type: "audit" as const,
      totals: grant.totals
        ? {
            count: payments.length,
            total: sumAmounts(payments.map((p) => p.amount)),
          }
        : null,
      items: details.filter((_, i) => grant.items.includes(i)),
    };
  if (role === "External Observer") return { type: "observer" as const };
  const balance = balances(entries)[role];
  if (role === "Boss Agent")
    return { type: "boss" as const, balance, items: details };
  return {
    type: "worker" as const,
    balance,
    items: entries.flatMap((e) =>
      e.kind === "Payout"
        ? e.payments
            .filter((p) => p.worker === role)
            .map((p) => ({ ...p, amount: parseAmount(p.amount) }))
        : [],
    ),
  };
}
export function paymentAmount(job: { amount: Amount | number }) {
  return parseAmount(job.amount);
}
export { cmpAmount, sumAmounts, unitsAllowZero, unitsOf };
