import { expect, it } from "vitest";
import { assessDisclosure } from "../src/disclosure";

const payments = [
  { worker: "Research", amount: "30" },
  { worker: "Summary", amount: "20" },
  { worker: "Translation", amount: "10" },
];

it("warns when a total plus two payments reveals the third", () => {
  const warning = assessDisclosure(
    "auditor",
    [
      { kind: "total", count: 3, total: "60" },
      { kind: "grant-item", payment: 0, amount: "30", worker: "Research" },
    ],
    { kind: "grant-item", payment: 1, amount: "20", worker: "Summary" },
    payments,
  );
  expect(warning.risks.join(" ")).toMatch(/reveals the remaining payment as 10/);
  expect(warning.suggestions.join(" ")).toMatch(/summary|fewer/);
  expect(warning.localOnly).toBe(true);
  expect(warning.cannotRevoke).toBe(true);
});

it("warns that multiple ARM receipts can link the signer", () => {
  const warning = assessDisclosure(
    "outsider",
    [
      {
        kind: "note",
        payment: 0,
        amount: "30",
        recipient: "addr-a",
        issuer: "boss-pay",
      },
    ],
    {
      kind: "note",
      payment: 1,
      amount: "20",
      recipient: "addr-b",
      issuer: "boss-pay",
    },
    payments,
  );
  expect(warning.risks.join(" ")).toMatch(/link those payments to one signer/);
});

it("keeps audiences separate", () => {
  const warning = assessDisclosure(
    "employee:Research",
    [],
    { kind: "minimum", payment: 0, minimum: "20" },
    payments,
  );
  expect(warning.risks.join(" ")).not.toMatch(/remaining payment as 10/);
});
