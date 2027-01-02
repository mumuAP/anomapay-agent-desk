import {
  assessDisclosure,
  type Audience,
  type Disclosure,
  type PaymentFact,
} from "./disclosure";

export function DisclosureWarning({
  audience,
  history,
  proposed,
  payments,
}: {
  audience: Audience;
  history: Disclosure[];
  proposed: Disclosure | null;
  payments: PaymentFact[];
}) {
  if (!proposed) return null;
  const warning = assessDisclosure(audience, history, proposed, payments);
  if (!warning.risks.length) return null;
  return (
    <aside className="edge" role="status">
      <strong>Cumulative disclosure warning · local only</strong>
      <p>
        This check looks at what {audience === "auditor" ? "the auditor" : audience === "outsider" ? "an outsider" : "this employee"} already
        received in this session, then estimates what the new export can reveal
        together with those earlier files.
      </p>
      {warning.risks.map((risk) => (
        <p key={risk}>{risk}</p>
      ))}
      <p>
        Suggestion: {warning.suggestions.join(" ")}
      </p>
      <p>
        This is a local warning. It cannot revoke files that were already
        exported.
      </p>
    </aside>
  );
}
