import { expect, it } from "vitest";
import {
  addAmount,
  cmpAmount,
  parseAmount,
  sumAmounts,
  unitsOf,
} from "../src/amount";
import { usagePace } from "../src/guardrails";

it("parses fractional amounts exactly to 18 decimal places", () => {
  expect(parseAmount("0.5")).toBe("0.5");
  expect(parseAmount("25.50")).toBe("25.5");
  expect(parseAmount(25)).toBe("25");
  expect(unitsOf("0.000000000000000001")).toBe(1n);
  expect(addAmount("0.1", "0.2")).toBe("0.3");
  expect(sumAmounts(["10.25", "20.25", "29.5"])).toBe("60");
  expect(cmpAmount("30.01", "30")).toBe(1);
});

it("rejects imprecise, oversized and empty amounts", () => {
  for (const bad of ["", "01", "1.", ".5", "1e-2", "1.1234567890123456789", "-1", "0", "1000000.1"])
    expect(() => parseAmount(bad)).toThrow();
  expect(parseAmount("0", { allowZero: true })).toBe("0");
});

it("estimates daily and recipient pace from exact spend", () => {
  const now = new Date("2027-01-02T12:00:00.000Z");
  const pace = usagePace("60", "100", now);
  expect(pace.spent).toBe("60");
  expect(pace.remaining).toBe("40");
  expect(pace.usedPercent).toBe("60");
  expect(pace.perHour).toBe("5");
  expect(pace.hoursToCap).toBe("8");
});
