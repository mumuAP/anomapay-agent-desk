import type { Entry } from "./ledger";
import { parseAmount, unitsOf } from "./amount";
export function warnings(
  history: Entry[],
  amount: string | number,
  address: string,
  now = Date.now(),
) {
  const edges = history.filter((e) => e.kind !== "Payout");
  const tips: string[] = [];
  const target = (() => {
    try {
      return unitsOf(parseAmount(amount));
    } catch {
      return null;
    }
  })();
  if (
    target !== null &&
    edges.some((e) => {
      try {
        const value = unitsOf(parseAmount(e.amount));
        const delta = value > target ? value - target : target - value;
        const window = value / 20n > unitsOf(1) ? value / 20n : unitsOf(1);
        return delta <= window;
      } catch {
        return false;
      }
    })
  )
    tips.push(
      "A public amount matches or is close. Review the link before proceeding.",
    );
  if (edges.some((e) => Date.parse(e.time) > now - 300000))
    tips.push("Another edge occurred within five minutes. Consider waiting.");
  if (edges.some((e) => e.address.toLowerCase() === address.toLowerCase()))
    tips.push("Reused public wallet. Consider a separate destination.");
  if (
    target !== null &&
    target >= unitsOf(10) &&
    target % unitsOf(1) === 0n &&
    (target / unitsOf(1)) % 5n !== 0n
  )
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
  amount: string | number;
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
