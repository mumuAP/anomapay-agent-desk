/** Exact demo-USDT amounts. Arithmetic uses 18-decimal base units, never IEEE floats. */

export const AMOUNT_DECIMALS = 18;
export const MAX_WHOLE = 1_000_000n;
const SCALE = 10n ** BigInt(AMOUNT_DECIMALS);
const MAX_UNITS = MAX_WHOLE * SCALE;

export type Amount = string;

const INTEGER = /^(?:0|[1-9]\d{0,6})$/;
const DECIMAL = /^(?:0|[1-9]\d{0,6})(?:\.\d{1,18})?$/;

export function unitsOf(amount: Amount | number | bigint): bigint {
  return parseUnits(amount, false);
}

export function unitsAllowZero(amount: Amount | number | bigint): bigint {
  return parseUnits(amount, true);
}

export function parseAmount(
  input: unknown,
  { allowZero = false }: { allowZero?: boolean } = {},
): Amount {
  return formatUnits(parseUnits(input, allowZero));
}

export function formatUnits(units: bigint): Amount {
  if (units < 0n) throw Error("Amount cannot be negative.");
  const whole = units / SCALE;
  const frac = units % SCALE;
  if (frac === 0n) return whole.toString();
  return whole.toString() + "." + frac.toString().padStart(AMOUNT_DECIMALS, "0").replace(/0+$/, "");
}

export function addAmount(a: Amount | number | bigint, b: Amount | number | bigint): Amount {
  return formatUnits(unitsAllowZero(a) + unitsAllowZero(b));
}

export function subAmount(a: Amount | number | bigint, b: Amount | number | bigint): Amount {
  const next = unitsAllowZero(a) - unitsAllowZero(b);
  if (next < 0n) throw Error("Amount cannot be negative.");
  return formatUnits(next);
}

export function cmpAmount(a: Amount | number | bigint, b: Amount | number | bigint): number {
  const left = unitsAllowZero(a);
  const right = unitsAllowZero(b);
  return left === right ? 0 : left < right ? -1 : 1;
}

export function sumAmounts(values: Array<Amount | number | bigint>): Amount {
  return formatUnits(values.reduce<bigint>((n, v) => n + unitsAllowZero(v), 0n));
}

export function amountFromUnknown(input: unknown, allowZero = false): Amount {
  return parseAmount(input, { allowZero });
}

function parseUnits(input: unknown, allowZero: boolean): bigint {
  let text: string;
  if (typeof input === "bigint") {
    if (input < 0n) throw Error("Use a positive amount up to 1,000,000.");
    text = input.toString();
  } else if (typeof input === "number") {
    if (!Number.isSafeInteger(input) || input < 0)
      throw Error("Use a decimal amount with up to 18 places.");
    text = String(input);
  } else if (typeof input === "string") {
    text = input.trim();
  } else {
    throw Error("Use a decimal amount with up to 18 places.");
  }
  if (allowZero ? !INTEGER.test(text) && !DECIMAL.test(text) : !isPositiveDecimal(text))
    throw Error(
      allowZero
        ? "Use a decimal amount from 0 to 1,000,000 with up to 18 places."
        : "Use a positive decimal amount up to 1,000,000 with up to 18 places.",
    );
  const [whole, frac = ""] = text.split(".");
  const units = BigInt(whole) * SCALE + BigInt((frac + "0".repeat(AMOUNT_DECIMALS)).slice(0, AMOUNT_DECIMALS) || "0");
  if (units > MAX_UNITS) throw Error("Use a decimal amount up to 1,000,000.");
  if (!allowZero && units <= 0n)
    throw Error("Use a positive decimal amount up to 1,000,000 with up to 18 places.");
  return units;
}

function isPositiveDecimal(text: string) {
  return DECIMAL.test(text) && text !== "0" && !/^0\.0+$/.test(text);
}

export function isAmount(input: unknown, allowZero = false): boolean {
  try {
    parseAmount(input, { allowZero });
    return true;
  } catch {
    return false;
  }
}
