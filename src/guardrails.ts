import { isValidPayAddress } from "@anomaorg/anoma-app-sdk";
import {
  checkAmount,
  balances,
  workers,
  type Job,
  type Entry,
  type Worker,
} from "./ledger";

export type Directory = Record<Worker, { address: string }>;
export type Policy = {
  cap: number;
  daily: number;
  threshold: number;
  paused: boolean;
  allowed: string[];
  storageError?: boolean;
  usage?: { day: string; total: number };
};
export type Order = Job & { address: string };
export function defaultsFor(team: Directory): Policy {
  return {
    cap: 50,
    daily: 100,
    threshold: 30,
    paused: false,
    allowed: workers.map((w) => team[w].address),
  };
}
export const snapshot = (jobs: Job[], team: Directory): Order[] =>
  jobs.map(({ worker, task, amount }) => ({
    worker,
    task,
    amount,
    address: team[worker].address,
  }));
export function spentToday(
  entries: Entry[],
  now = new Date(),
  usage?: Policy["usage"],
) {
  const day = now.toISOString().slice(0, 10);
  // Stored totals already include this round's settled payments.
  if (usage) return usage.day === day ? usage.total : 0;
  return entries.reduce(
    (total, e) =>
      e.kind === "Payout" && e.time.slice(0, 10) === day
        ? total + e.payments.reduce((n, p) => n + p.amount, 0)
        : total,
    0,
  );
}
export type Decision = {
  state: "blocked" | "review" | "ready";
  reason: string;
};
export function assess(
  policy: Policy,
  orders: Order[],
  team: Directory,
  entries: Entry[],
  now = new Date(),
): Decision {
  const block = (reason: string): Decision => ({ state: "blocked", reason });
  if (policy.storageError)
    return block("Browser storage unavailable. Payouts are paused.");
  if (policy.paused)
    return block("Emergency pause is on. All payouts are stopped.");
  if (
    ![policy.cap, policy.daily, policy.threshold].every(
      (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1_000_000,
    )
  )
    return block("Set whole limits from 0 to 1,000,000.");
  if (!orders.length) return block("Select at least one worker.");
  if (new Set(orders.map((o) => o.worker)).size !== orders.length)
    return block("Duplicate worker in batch.");
  let sum = 0;
  for (const o of orders) {
    try {
      checkAmount(o.amount);
    } catch {
      return block("Use whole units from 1 to 1,000,000.");
    }
    if (!o.task.trim()) return block("Enter a task for each worker.");
    if (
      !workers.includes(o.worker) ||
      !isValidPayAddress(o.address) ||
      team[o.worker].address !== o.address ||
      !policy.allowed.includes(o.address)
    )
      return block(o.worker + " is not on the Pay Address allowlist.");
    sum += o.amount;
  }
  if (sum > balances(entries)["Boss Agent"])
    return block("Insufficient shielded balance.");
  if (orders.some((o) => o.amount > policy.cap))
    return block("Per-payment cap exceeded.");
  if (spentToday(entries, now, policy.usage) + sum > policy.daily)
    return block("Daily cumulative cap exceeded.");
  return orders.some((o) => o.amount > policy.threshold)
    ? { state: "review", reason: "One or more payments need human approval." }
    : { state: "ready", reason: "All payments are within policy." };
}
