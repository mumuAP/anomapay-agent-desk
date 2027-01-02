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
import {
  cmpAmount,
  formatUnits,
  parseAmount,
  sumAmounts,
  unitsAllowZero,
  unitsOf,
  type Amount,
} from "./amount";

export type Directory = Record<Agent, { address: string }>;
export type Policy = {
  cap: Amount | number;
  daily: Amount | number;
  threshold: Amount | number;
  paused: boolean;
  until?: number;
  caps?: Record<string, Amount | number>;
  allowed: string[];
  storageError?: boolean;
  usage?: { day: string; total: Amount | number };
};
export type Order = Job & { address: string };
export function defaultsFor(team: Directory): Policy {
  return {
    cap: "50",
    daily: "100",
    threshold: "30",
    paused: false,
    allowed: workers.map((w) => team[w].address),
  };
}
export const snapshot = (jobs: Job[], team: Directory): Order[] =>
  jobs.map(({ worker, task, amount, address }) => ({
    worker,
    task,
    amount: parseAmount(amount),
    address: address ?? team[worker as Agent]?.address ?? "",
  }));
export function spentToday(
  entries: Entry[],
  now = new Date(),
  usage?: Policy["usage"],
) {
  const day = now.toISOString().slice(0, 10);
  // Stored totals already include this round's settled payments.
  if (usage) return usage.day === day ? parseAmount(usage.total, { allowZero: true }) : "0";
  return formatUnits(
    entries.reduce(
      (total, e) =>
        e.kind === "Payout" && e.time.slice(0, 10) === day
          ? total + e.payments.reduce((n, p) => n + unitsOf(p.amount), 0n)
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
  try {
    parseAmount(policy.cap, { allowZero: true });
    parseAmount(policy.daily, { allowZero: true });
    parseAmount(policy.threshold, { allowZero: true });
  } catch {
    return block("Set decimal limits from 0 to 1,000,000.");
  }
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
      return block("Use a positive decimal amount up to 1,000,000 with up to 18 places.");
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
      a.reduce((n, p) => n + unitsOf(p.amount), unitsOf(o.amount));
    if (
      policy.caps?.[o.address] !== undefined &&
      combined(today) > unitsAllowZero(policy.caps[o.address])
    )
      return block("Recipient cap exceeded.");
    if (recent.length && combined(recent) > unitsAllowZero(policy.threshold))
      split = true;
    sum += unitsOf(o.amount);
  }
  if (sum > exactBalances(entries)[sender])
    return block("Insufficient shielded balance.");
  if (orders.some((o) => cmpAmount(o.amount, policy.cap) > 0))
    return block("Per-payment cap exceeded.");
  if (
    unitsAllowZero(spentToday(entries, now, policy.usage)) + sum >
    unitsAllowZero(policy.daily)
  )
    return block("Daily cumulative cap exceeded.");
  if (split)
    return {
      state: "review",
      reason:
        "Split payment detected within 60 seconds. Review the combined amount.",
    };
  return orders.some((o) => cmpAmount(o.amount, policy.threshold) > 0)
    ? { state: "review", reason: "One or more payments need human approval." }
    : { state: "ready", reason: "All payments are within policy." };
}

export function recipientSpentToday(
  entries: Entry[],
  address: string,
  now = new Date(),
) {
  const day = now.toISOString().slice(0, 10);
  return formatUnits(
    entries.reduce((total, e) => {
      if (e.kind !== "Payout" || e.time.slice(0, 10) !== day) return total;
      return (
        total +
        e.payments
          .filter((p) => p.address === address)
          .reduce((n, p) => n + unitsOf(p.amount), 0n)
      );
    }, 0n),
  );
}

export type Pace = {
  spent: Amount;
  cap: Amount;
  remaining: Amount;
  usedPercent: string;
  perHour: Amount;
  hoursToCap: string | null;
};

export function usagePace(
  spent: Amount | number,
  cap: Amount | number,
  now = new Date(),
): Pace {
  const spentUnits = unitsAllowZero(spent);
  const capUnits = unitsAllowZero(cap);
  const remaining = capUnits > spentUnits ? capUnits - spentUnits : 0n;
  const midnight = Date.parse(now.toISOString().slice(0, 10) + "T00:00:00.000Z");
  const elapsedMs = Math.max(now.getTime() - midnight, 60_000);
  const perHourUnits = (spentUnits * 3_600_000n) / BigInt(elapsedMs);
  const hoursToCap =
    remaining === 0n
      ? "0"
      : perHourUnits === 0n
        ? null
        : formatHours((remaining * 3_600_000n) / perHourUnits);
  const usedPercent =
    capUnits === 0n
      ? spentUnits === 0n
        ? "0"
        : "100"
      : formatPercent(spentUnits, capUnits);
  return {
    spent: formatUnits(spentUnits),
    cap: formatUnits(capUnits),
    remaining: formatUnits(remaining),
    usedPercent,
    perHour: formatUnits(perHourUnits),
    hoursToCap,
  };
}

function formatPercent(spent: bigint, cap: bigint) {
  const hundredths = (spent * 10000n) / cap;
  const whole = hundredths / 100n;
  const frac = hundredths % 100n;
  return frac === 0n ? whole.toString() : whole.toString() + "." + frac.toString().padStart(2, "0").replace(/0+$/, "");
}

function formatHours(ms: bigint) {
  const hundredths = (ms * 100n) / 3_600_000n;
  const whole = hundredths / 100n;
  const frac = hundredths % 100n;
  return frac === 0n ? whole.toString() : whole.toString() + "." + frac.toString().padStart(2, "0").replace(/0+$/, "");
}

export { sumAmounts };
export type { Worker };
