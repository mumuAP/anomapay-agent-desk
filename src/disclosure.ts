import { parseAmount, subAmount, sumAmounts, unitsOf, type Amount } from "./amount";

export type Audience = "auditor" | "outsider" | `employee:${string}`;

export type Disclosure =
  | { kind: "total"; count: number; total: Amount }
  | { kind: "minimum"; payment: number; minimum: Amount }
  | {
      kind: "note";
      payment: number;
      amount: Amount;
      recipient: string;
      issuer: string;
    }
  | { kind: "grant-totals"; count: number; total: Amount }
  | { kind: "grant-item"; payment: number; amount: Amount; worker: string };

export type PaymentFact = {
  worker: string;
  amount: Amount | number;
  address?: string;
};

export type DisclosureWarning = {
  audience: Audience;
  risks: string[];
  suggestions: string[];
  localOnly: true;
  cannotRevoke: true;
};

export function audienceLabel(audience: Audience) {
  if (audience === "auditor") return "auditor";
  if (audience === "outsider") return "outsider";
  return audience.slice("employee:".length);
}

export function assessDisclosure(
  audience: Audience,
  history: Disclosure[],
  proposed: Disclosure,
  payments: PaymentFact[],
): DisclosureWarning {
  const combined = [...history, proposed];
  const risks: string[] = [];
  const suggestions: string[] = [];
  const amounts = payments.map((p) => parseAmount(p.amount));
  const total = amounts.length ? sumAmounts(amounts) : "0";
  const known = new Map<number, Amount>();
  let sawTotal = false;
  let count = amounts.length;
  const issuers = new Set<string>();
  let notes = 0;

  for (const item of combined) {
    if (item.kind === "total" || item.kind === "grant-totals") {
      sawTotal = true;
      count = item.count;
    }
    if (item.kind === "note") {
      known.set(item.payment, parseAmount(item.amount));
      issuers.add(item.issuer);
      notes++;
    }
    if (item.kind === "grant-item") known.set(item.payment, parseAmount(item.amount));
  }

  if (sawTotal && amounts.length > 1 && known.size === amounts.length - 1) {
    const missing = amounts.findIndex((_, i) => !known.has(i));
    if (missing >= 0) {
      const revealed = subAmount(total, sumAmounts([...known.values()]));
      risks.push(
        `A public total of ${total} across ${count} payments, plus disclosure of ${known.size} of them, reveals the remaining payment as ${revealed}.`,
      );
      suggestions.push("Disclose only the summary, or share fewer individual amounts.");
    }
  } else if (sawTotal && known.size === amounts.length && amounts.length > 0) {
    risks.push(
      `The total and every individual amount are now available to this ${audienceLabel(audience)}.`,
    );
    suggestions.push("Keep either the summary or the individual amounts, not both.");
  } else if (sawTotal && known.size > 0) {
    risks.push(
      "A total plus some individual amounts narrows the remaining payments, even when one amount is not yet uniquely determined.",
    );
    suggestions.push("Prefer a summary-only disclosure unless the extra fields are required.");
  }

  if (notes >= 2 && issuers.size === 1) {
    risks.push(
      "Multiple ARM note receipts carry the same issuer Pay Address, so this audience can link those payments to one signer.",
    );
    suggestions.push("Share one note, or a summary that omits the issuer, if linkage is a concern.");
  } else if (proposed.kind === "note" && history.some((h) => h.kind === "note")) {
    risks.push(
      "Another ARM note was already exported to this audience. A second note can link the signer.",
    );
    suggestions.push("Disclose only a summary or fewer fields.");
  }

  if (proposed.kind === "note") {
    risks.push(
      "An ARM note export reveals that payment's amount, recipient and issuer. It is not a zero-knowledge receipt.",
    );
  }

  if (!risks.length && history.length) {
    risks.push(
      "This audience already received earlier exports. Combined files can reveal more than any single receipt.",
    );
    suggestions.push("Review earlier exports to the same audience before sharing more fields.");
  }

  if (!suggestions.length)
    suggestions.push("Disclose only a summary or fewer fields when the extra detail is unnecessary.");

  return {
    audience,
    risks,
    suggestions: [...new Set(suggestions)],
    localOnly: true,
    cannotRevoke: true,
  };
}

export function disclosureNeedsWarning(warning: DisclosureWarning) {
  return warning.risks.length > 0;
}

export function paymentIndex(
  payments: PaymentFact[],
  worker: string,
  amount: Amount | number,
) {
  const target = parseAmount(amount);
  return payments.findIndex(
    (p) => p.worker === worker && parseAmount(p.amount) === target,
  );
}

export { unitsOf };
