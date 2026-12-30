import type { Policy } from "./guardrails";

export const storageKey = "anomapay-agent-desk.guardrails.v1";
type Store = Pick<Storage, "getItem" | "setItem">;
type Limits = { day: string; total: number; daily: number; paused: boolean };
const valid = (n: number) =>
  Number.isSafeInteger(n) && n >= 0 && n <= 1_000_000;

function save(store: Store, { day, total, daily, paused }: Limits) {
  const data = { day, total, daily, paused };
  store.setItem(storageKey, JSON.stringify(data));
  return data;
}
export function loadLimits(store: Store, now = new Date()): Limits {
  const day = now.toISOString().slice(0, 10);
  const raw = store.getItem(storageKey);
  if (raw === null)
    return save(store, { day, total: 0, daily: 100, paused: false });
  const data = JSON.parse(raw);
  if (
    typeof data?.day !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(data.day) ||
    !valid(data.total) ||
    !valid(data.daily) ||
    typeof data.paused !== "boolean"
  )
    throw Error("Invalid guardrail data.");
  if (data.day !== day) return save(store, { ...data, day, total: 0 });
  return data;
}

export function editLimits(
  store: Store,
  patch: Partial<Pick<Limits, "daily" | "paused">>,
  now = new Date(),
) {
  const data = loadLimits(store, now);
  if (patch.daily !== undefined && valid(patch.daily)) data.daily = patch.daily;
  if (patch.paused !== undefined) data.paused = patch.paused;
  return save(store, data);
}

// Recheck the latest budget after async compilation, before accepting the ledger entry.
export function charge(
  store: Store,
  amount: number | bigint,
  now = new Date(),
) {
  const data = loadLimits(store, now);
  if (
    data.paused ||
    (typeof amount === "number" && !valid(amount)) ||
    BigInt(amount) <= 0n ||
    BigInt(data.total) + BigInt(amount) > BigInt(data.daily)
  )
    throw Error("Payment blocked by current limits.");
  return save(store, {
    ...data,
    total: Number(BigInt(data.total) + BigInt(amount)),
  });
}
export function applyLimits(p: Policy, data: Limits): Policy {
  return {
    ...p,
    paused: data.paused,
    daily: data.daily,
    usage: { day: data.day, total: data.total },
    storageError: false,
  };
}
export function refreshLimits(p: Policy): Policy {
  try {
    return applyLimits(p, loadLimits(window.localStorage));
  } catch {
    return { ...p, paused: true, storageError: true };
  }
}
