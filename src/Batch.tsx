import { useState } from "react";
import { isValidPayAddress } from "@anomaorg/anoma-app-sdk";
import { parseAmount, sumAmounts } from "./amount";
import { assess, type Order } from "./guardrails";
import type { DeskProps, Contact } from "./Contacts";
export function readRows(text: string, contacts: Contact[]) {
  const jobs: Order[] = [],
    errors: string[] = [];
  const lines = text.split(/\r?\n/);
  if (lines.length > 52)
    return { jobs, errors: ["Use up to 50 payments per batch."] };
  lines.forEach((line, index) => {
    if (
      !line.trim() ||
      (!index && line.trim().toLowerCase() === "address,amount,purpose")
    )
      return;
    const cells = line.split(",").map((s) => s.trim());
    const [address, value, task] = cells;
    const contact = contacts.find((c) => c.address === address);
    const fail = (s: string) => errors.push("Line " + (index + 1) + " · " + s);
    if (cells.length !== 3 || line.includes('"'))
      return fail("Expected three unquoted columns.");
    if (
      cells.some((cell) => /^[=+@\-＝＋＠－]/.test(cell.normalize("NFKC"))) ||
      /[\x00-\x1f]/.test(line)
    )
      return fail("Unsafe formula or control character.");
    if (!isValidPayAddress(address)) return fail("Invalid Pay Address.");
    try {
      parseAmount(value);
    } catch {
      return fail("Invalid decimal amount.");
    }
    if (!task || task.length > 64)
      return fail("Purpose must contain 1–64 characters.");
    if (!contact) return fail("Add this address to contacts first.");
    if (jobs.some((j) => j.address === address))
      return fail("Duplicate recipient.");
    if (jobs.length >= 50) return fail("Batch limit exceeded.");
    jobs.push({
      address,
      amount: parseAmount(value),
      task,
      worker: contact.name,
    });
  });
  return { jobs, errors };
}
export function Batch({
  policy,
  team,
  entries,
  contacts,
  busy,
  sender,
  run,
}: DeskProps) {
  const [text, set] = useState(""),
    [status, say] = useState("");
  const { jobs, errors } = readRows(text, contacts);
  const rule = assess(policy, jobs, team, entries, new Date(), sender);
  return (
    <details className="card tools">
      <summary>Batch payments · CSV</summary>
      <p>
        Add contacts first. Paste up to 50 rows of address,amount,purpose with
        an optional header. Use decimal demo USDT with up to 18 places and plain
        text without quotes, formulas or extra commas.
      </p>
      <textarea
        aria-label="Batch CSV"
        maxLength={16000}
        placeholder="address,amount,purpose"
        disabled={busy}
        value={text}
        onChange={(e) => {
          set(e.target.value);
          say("");
        }}
      />
      {errors.map((s) => (
        <p className="danger" key={s}>
          {s}
        </p>
      ))}
      {jobs.map((j) => (
        <p key={j.address}>
          {j.worker} · {j.task} · {j.amount} demo USDT
        </p>
      ))}
      {!!jobs.length && (
        <p>
          <b>
            Total {sumAmounts(jobs.map((j) => j.amount))}{" "}
            demo USDT
          </b>{" "}
          · {rule.reason}
        </p>
      )}
      <button
        disabled={busy || !!errors.length || rule.state === "blocked"}
        onClick={async () => {
          if (await run({ kind: "Payout", jobs, sender }, jobs)) {
            say("Batch compiled locally.");
            set("");
          } else say("Batch blocked.");
        }}
      >
        Approve CSV batch
      </button>
      <p role="status">{status}</p>
    </details>
  );
}
