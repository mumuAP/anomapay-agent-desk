import { Eye } from "lucide-react";
import type { Entry } from "./ledger";
export function PublicActivity({ entries }: { entries: Entry[] }) {
  return (
    <div className="body">
      <h2>
        <Eye /> Public activity
      </h2>
      <p>
        Open an event to inspect public commitments and nullifiers. Ownership
        stays hidden.
      </p>
      {!entries.length && <p>No public events yet.</p>}
      {entries.map((e, i) => (
        <div className="event" key={i}>
          <h3>
            {e.kind === "Payout"
              ? "Shielded activity"
              : e.kind + " · " + e.amount + " demo USDT"}
          </h3>
          <code>{e.time}</code>
          {e.kind === "Payout" ? (
            <p>Sender, recipient and amount hidden.</p>
          ) : (
            <code>{e.address}</code>
          )}
          <details>
            <summary>Public signals</summary>
            {e.commitments.map((t) => (
              <code key={t}>Commitment {t}</code>
            ))}
            {e.nullifiers.map((t) => (
              <code key={t}>Nullifier {t}</code>
            ))}
          </details>
        </div>
      ))}
    </div>
  );
}
