import type { Policy } from "./guardrails";
import { formatUnits, parseAmount, unitsAllowZero, unitsOf, type Amount } from "./amount";

export const storageKey = "anomapay-agent-desk.guardrails.v1";
type Store = Pick<Storage, "getItem" | "setItem">;
type Limits = { day: string; total: Amount; daily: Amount; paused: boolean };

function readAmount(value: unknown, allowZero: boolean): Amount {
  if (typeof value === "number" && Number.isSafeInteger(value))
    return parseAmount(value, { allowZero });
  return parseAmount(value, { allowZero });
}

function save(store: Store, { day, total, daily, paused }: Limits) {
  const data = { day, total, daily, paused };
  store.setItem(storageKey, JSON.stringify(data));
  return data;
}
export function loadLimits(store: Store, now = new Date()): Limits {
  const day = now.toISOString().slice(0, 10);
  const raw = store.getItem(storageKey);
  if (raw === null)
    return save(store, { day, total: "0", daily: "100", paused: false });
  const data = JSON.parse(raw);
  if (
    typeof data?.day !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(data.day) ||
    typeof data.paused !== "boolean"
  )
    throw Error("Invalid guardrail data.");
  const total = readAmount(data.total, true);
  const daily = readAmount(data.daily, true);
  if (data.day !== day) return save(store, { day, total: "0", daily, paused: data.paused });
  return { day, total, daily, paused: data.paused };
}

export function editLimits(
  store: Store,
  patch: { daily?: Amount | number; paused?: boolean },
  now = new Date(),
) {
  const data = loadLimits(store, now);
  if (patch.daily !== undefined) data.daily = parseAmount(patch.daily, { allowZero: true });
  if (patch.paused !== undefined) data.paused = patch.paused;
  return save(store, data);
}

// Recheck the latest budget after async compilation, before accepting the ledger entry.
export function charge(
  store: Store,
  amount: Amount | number | bigint,
  now = new Date(),
) {
  const data = loadLimits(store, now);
  const add = typeof amount === "bigint" ? amount : unitsOf(amount);
  if (data.paused || add <= 0n || unitsAllowZero(data.total) + add > unitsAllowZero(data.daily))
    throw Error("Payment blocked by current limits.");
  return save(store, {
    ...data,
    total: formatUnits(unitsAllowZero(data.total) + add),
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
