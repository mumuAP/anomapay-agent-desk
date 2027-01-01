import "./wasm-loader.mjs";
import { beforeAll, it, expect } from "vitest";
import { initialize } from "../src/arm";
import { runLab } from "../src/adversarial";
beforeAll(initialize);
it("stops or flags every attack and keeps legitimate requests", () => {
  const r = runLab();
  expect(r.rows).toHaveLength(31);
  expect(r.mismatches).toBe(0);
  expect(r.attacksStopped).toBe(r.attacks);
  expect(r.legitKept).toBe(r.legit);
});
it("gives the same result on every run", () => {
  const a = runLab();
  const b = runLab();
  expect(a.rows.map((x) => x.actual)).toEqual(b.rows.map((x) => x.actual));
  expect(a.sweep).toEqual(b.sweep);
});
it("finds no policy violation in the seeded sweep", () => {
  const r = runLab();
  expect(r.sweep.total).toBe(200);
  expect(r.sweep.violations).toBe(0);
  expect(r.sweep.wrongBlocks).toBe(0);
});
it("flags a split payment instead of approving it silently", () => {
  const row = runLab().rows.find((x) => x.id === "A11")!;
  expect(row.actual).toBe("review");
});
