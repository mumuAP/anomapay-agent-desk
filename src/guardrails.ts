import { isValidPayAddress } from "@anomaorg/anoma-app-sdk";
import {
  agents,
  type Agent,
  checkAmount,
  exactBalances,
  workers,
  type Job,
  type Entry,
  type Worker,
} from "./ledger";

export type Directory = Record<Agent, { address: string }>;
export type Policy = {
  cap: number;
  daily: number;
  threshold: number;
  paused: boolean;
  until?: number;
  caps?: Record<string, number>;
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
  jobs.map(({ worker, task, amount, address }) => ({
    worker,
    task,
    amount,
    address: address ?? team[worker as Agent]?.address ?? "",
  }));
export function spentToday(
  entries: Entry[],
  now = new Date(),
  usage?: Policy["usage"],
) {
  const day = now.toISOString().slice(0, 10);
  // Stored totals already include this round's settled payments.
  if (usage) return usage.day === day ? usage.total : 0;
  return Number(
    entries.reduce(
      (total, e) =>
        e.kind === "Payout" && e.time.slice(0, 10) === day
          ? total + e.payments.reduce((n, p) => n + BigInt(p.amount), 0n)
          : total,
      0n,
    ),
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
  sender: Agent = "Boss Agent",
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
  if (
    new Set(orders.map((o) => o.worker)).size !== orders.length ||
    new Set(orders.map((o) => o.address)).size !== orders.length
  )
    return block("Duplicate worker in batch.");
  if (policy.until !== undefined && !(policy.until > now.getTime()))
    return block("Authorization expired.");
  let split = false;
  let sum = 0n;
  for (const o of orders) {
    try {
      checkAmount(o.amount);
    } catch {
      return block("Use whole units from 1 to 1,000,000.");
    }
    if (!o.task.trim()) return block("Enter a task for each worker.");
    if (
      o.address === team[sender].address ||
      (agents.includes(o.worker as Agent)
        ? team[o.worker as Agent].address !== o.address
        : agents.some((a) => team[a].address === o.address)) ||
      !isValidPayAddress(o.address) ||
      !policy.allowed.includes(o.address)
    )
      return block(o.worker + " is not on the Pay Address allowlist.");
    const past = entries.flatMap((e) =>
      e.kind === "Payout"
        ? e.payments
            .filter((p) => p.address === o.address)
            .map((p) => ({ amount: p.amount, time: e.time }))
        : [],
    );
    const today = past.filter(
      (p) => p.time.slice(0, 10) === now.toISOString().slice(0, 10),
    );
    const recent = past.filter(
      (p) => Date.parse(p.time) > now.getTime() - 60000,
    );
    const combined = (a: typeof past) =>
      a.reduce((n, p) => n + BigInt(p.amount), BigInt(o.amount));
    if (
      policy.caps?.[o.address] !== undefined &&
      combined(today) > BigInt(policy.caps[o.address])
    )
      return block("Recipient cap exceeded.");
    if (recent.length && combined(recent) > BigInt(policy.threshold))
      split = true;
    sum += BigInt(o.amount);
  }
  if (sum > exactBalances(entries)[sender])
    return block("Insufficient shielded balance.");
  if (orders.some((o) => o.amount > policy.cap))
    return block("Per-payment cap exceeded.");
  if (
    BigInt(spentToday(entries, now, policy.usage)) + sum >
    BigInt(policy.daily)
  )
    return block("Daily cumulative cap exceeded.");
  if (split)
    return {
      state: "review",
      reason:
        "Split payment detected within 60 seconds. Review the combined amount.",
    };
  return orders.some((o) => o.amount > policy.threshold)
    ? { state: "review", reason: "One or more payments need human approval." }
    : { state: "ready", reason: "All payments are within policy." };
}
