import "./wasm-loader.mjs";
import { beforeAll, expect, it } from "vitest";
import { identity, initialize } from "../src/arm";
import { readRows } from "../src/Batch";
beforeAll(initialize);
it("locates invalid CSV rows and excludes formula cells", () => {
  const address = identity().address;
  const rows = readRows(
    [
      "address,amount,purpose",
      address + ",2.5,Report",
      "bad,5,Design",
      address + ",1e3,Test",
      address + ",1, =CMD()",
      address + ",3,Again",
    ].join("\n"),
    [{ name: "ABC", address }],
  );
  expect(rows.jobs).toHaveLength(1);
  expect(rows.jobs[0].amount).toBe("2.5");
  expect(rows.errors.map((s) => s.split(" ·")[0])).toEqual([
    "Line 3",
    "Line 4",
    "Line 5",
    "Line 6",
  ]);
  expect(rows.errors[2]).toMatch(/formula/);
});
