import "./wasm-loader.mjs";
import { it, expect, beforeAll } from "vitest";
import { initialize, identity } from "../src/arm";
import { phrase } from "../src/phrase";
beforeAll(initialize);
it("drafts unsigned English and Chinese requests only for unambiguous contacts", () => {
  const address = identity().address,
    list = [{ name: "Research", address }];
  for (const s of [
    "pay Research 25 for the report",
    "给 Research 25 用于报告",
    "付给 Research 25 USDT，用途：报告",
    "给Research25用于报告",
    "转给Research25元，作为报告",
  ]) {
    const r = phrase(s, list);
    expect(r.recipient).toBe(address);
    expect(r.amount).toBe("25");
    expect(r.signature).toBeUndefined();
  }
  expect(phrase("pay Research 25.5 for the report", list).amount).toBe("25.5");
  for (const s of [
    "pay Bob 25 for work",
    "pay Research -1 for work",
    "pay Research 25",
  ])
    expect(() => phrase(s, list)).toThrow();
  expect(() => phrase("pay Research 1 for work", list.concat(list))).toThrow();
});
