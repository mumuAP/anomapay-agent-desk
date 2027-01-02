import "./wasm-loader.mjs";
import { beforeAll, expect, it } from "vitest";
import { initialize, identities, compile } from "../src/arm";
import { units } from "../src/config";
import { balances } from "../src/ledger";
import { createIntent, parseIntent } from "../src/intents";
import { assess, defaultsFor, snapshot } from "../src/guardrails";

beforeAll(initialize);

it("compiles a fractional payout and keeps exact change", async () => {
  const team = identities();
  const mint = await compile(team, [], { kind: "Shield", amount: "10.5" });
  const paid = await compile(team, [mint], {
    kind: "Payout",
    jobs: [{ worker: "Research", amount: "3.25", task: "Draft" }],
  });
  expect(paid.notes.Research[0].quantity).toBe(units("3.25"));
  expect(balances([mint.entry, paid.entry]).Research).toBe("3.25");
  expect(balances([mint.entry, paid.entry])["Boss Agent"]).toBe("7.25");
});

it("accepts the same fractional amount in requests and policy checks", () => {
  const team = identities();
  const request = createIntent(team.Research.address, "12.75", "Brief");
  expect(parseIntent(request).amount).toBe("12.75");
  const policy = { ...defaultsFor(team), cap: "20.5", daily: "40.5", threshold: "10" };
  const entries = [
    {
      kind: "Shield" as const,
      amount: "50",
      address: "local",
      commitments: [],
      nullifiers: [],
      time: new Date().toISOString(),
    },
  ];
  expect(
    assess(policy, snapshot([{ worker: "Research", amount: "12.75", task: "Brief" }], team), team, entries)
      .state,
  ).toBe("review");
});
