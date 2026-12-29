import { it, expect } from "vitest";
import { warnings } from "../src/Edges";
it("flags matching public edges, short windows, reuse and unusual endings", () => {
  const e = {
    kind: "Shield" as const,
    amount: 100,
    address: "Wallet",
    commitments: [],
    nullifiers: [],
    time: new Date(0).toISOString(),
  };
  expect(warnings([e], 103, "wallet", 5000)).toHaveLength(4);
  expect(warnings([e], 100, "other", 300000)).toHaveLength(1);
  expect(warnings([e], 80, "other", 300000)).toEqual([]);
});
