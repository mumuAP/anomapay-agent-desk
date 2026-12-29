import type { Entry } from "./ledger";
export function warnings(
  history: Entry[],
  amount: number,
  address: string,
  now = Date.now(),
) {
  const edges = history.filter((e) => e.kind !== "Payout");
  const tips: string[] = [];
  if (
    edges.some(
      (e) => Math.abs(e.amount - amount) <= Math.max(1, e.amount * 0.05),
    )
  )
    tips.push(
      "A public amount matches or is close. Review the link before proceeding.",
    );
  if (edges.some((e) => Date.parse(e.time) > now - 300000))
    tips.push("Another edge occurred within five minutes. Consider waiting.");
  if (edges.some((e) => e.address.toLowerCase() === address.toLowerCase()))
    tips.push("Reused public wallet. Consider a separate destination.");
  if (amount >= 10 && Number.isInteger(amount) && amount % 5 !== 0)
    tips.push(
      "Distinctive last digit. Consider a round amount if appropriate.",
    );
  return tips;
}
export function Edges({
  entries,
  amount,
  address,
}: {
  entries: Entry[];
  amount: number;
  address: string;
}) {
  const tips = warnings(entries, amount, address);
  return (
    <aside className="edge">
      <strong>Public edge · heuristic</strong> Wallet, timing and amount are
      visible.{" "}
      {tips.length
        ? tips.join(" ")
        : "Check for matching amounts, short delays, address reuse and unusual endings."}
    </aside>
  );
}
