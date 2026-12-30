import { useEffect, useState } from "react";
import { ShieldCheck, LockKeyhole, Eye, ChevronRight } from "lucide-react";
import type { Contact } from "./Contacts";
import { type Job } from "./ledger";
import { previewPayout, wallet, type Result, type Team } from "./arm";
import {
  spentToday,
  type Policy,
  type Order,
  type Decision,
} from "./guardrails";
import { short } from "./Panels";

type Props = {
  contacts: Contact[];
  team: Team;
  history: Result[];
  policy: Policy;
  set: (p: Policy) => void;
  busy: boolean;
};
export function Guardrails({ contacts, history, policy: p, set, busy }: Props) {
  const spent = spentToday(
    history.map((r) => r.entry),
    new Date(),
    p.usage,
  );
  return (
    <section className="rules">
      <header>
        <h3>
          <ShieldCheck /> Human guardrails
        </h3>
        <label className={p.paused ? "danger" : ""}>
          <input
            type="checkbox"
            checked={p.paused}
            disabled={busy}
            onChange={() => set({ ...p, paused: !p.paused })}
          />
          Emergency pause
        </label>
      </header>
      <div className="limits">
        {(
          [
            ["cap", "Per-payment cap"],
            ["daily", "Daily cumulative cap"],
            ["threshold", "Approval above"],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              type="number"
              min={0}
              max={1000000}
              disabled={busy}
              value={Number.isNaN(p[k]) ? "" : p[k]}
              onChange={(e) => set({ ...p, [k]: e.target.valueAsNumber })}
            />
          </label>
        ))}
      </div>
      <p>{spent} spent today · demo USDT · UTC · saved in this browser</p>
      <p>
        Reset and reload keep daily usage and emergency pause. Usage resets at
        00:00 UTC.
      </p>
      <details>
        <summary>
          Pay Address allowlist ·{" "}
          {contacts.filter((c) => p.allowed.includes(c.address)).length} /{" "}
          {contacts.length}
        </summary>
        {contacts.map(({ name: w, address: a }) => {
          const checked = p.allowed.includes(a);
          return (
            <label key={w}>
              <input
                aria-label={"Allow " + w}
                type="checkbox"
                disabled={busy}
                checked={checked}
                onChange={() =>
                  set({
                    ...p,
                    allowed: checked
                      ? p.allowed.filter((v) => v !== a)
                      : [...p.allowed, a],
                  })
                }
              />
              {w}
              <code title={a}>{short(a)}</code>
            </label>
          );
        })}
      </details>
    </section>
  );
}

export function Review({
  orders,
  decision,
  approve,
  reject,
  busy,
}: {
  orders: Order[];
  decision: Decision;
  approve: () => void;
  reject: () => void;
  busy: boolean;
}) {
  return (
    <section className="review">
      <h3>
        Approval queue <small>Pending approval</small>
      </h3>
      <p>
        One batch · {orders.reduce((n, o) => n + o.amount, 0)} demo USDT.
        Approval releases all listed payments together.
      </p>
      {orders.map((o) => (
        <div className="line" key={o.worker}>
          <span>
            {o.worker} · {o.task}
            <code>{short(o.address)}</code>
          </span>
          <b>{o.amount} demo USDT</b>
        </div>
      ))}
      {decision.state !== "ready" && (
        <p className="danger">{decision.reason}</p>
      )}
      <div className="actions">
        <button
          className="primary"
          disabled={busy || decision.state === "blocked"}
          onClick={approve}
        >
          Approve
        </button>
        <button disabled={busy} onClick={reject}>
          Reject
        </button>
      </div>
    </section>
  );
}
export function Diff({
  team,
  history,
  jobs,
  decision,
}: {
  team: Team;
  history: Result[];
  jobs: Job[];
  decision: Decision;
}) {
  const key = JSON.stringify(jobs);
  const [preview, show] = useState<{
    key: string;
    tags?: ReturnType<typeof previewPayout>;
  }>();
  useEffect(() => {
    if (decision.state === "blocked") {
      show(undefined);
      return;
    }
    const id = setTimeout(() => {
      try {
        show({ key, tags: previewPayout(team, history, JSON.parse(key)) });
      } catch {
        show({ key });
      }
    }, 180);
    return () => clearTimeout(id);
  }, [key, team, history, decision.state]);
  const tags = preview?.key === key ? preview.tags : undefined;
  return (
    <section className="diff">
      <h3>Before you send</h3>
      <div className="sides">
        <section>
          <strong>
            <Eye /> Exposed
          </strong>
          <h4>Standard Public ERC-20 Transfer</h4>
          <p>
            Boss Agent <code>{wallet("Boss Agent")}</code>
          </p>
          {jobs.map((j) => (
            <div key={j.worker}>
              <span>
                <ChevronRight />
                {j.worker} · {j.amount || 0} demo USDT
              </span>
              <code>{wallet(j.worker as import("./ledger").Worker)}</code>
            </div>
          ))}
          <p>Anyone could map this team and compare rates.</p>
        </section>
        <section>
          <strong>
            <LockKeyhole /> Hidden
          </strong>
          <h4>AnomaPay ARM Shielded Transaction</h4>
          <p>
            Sender, recipients and amounts stay hidden. The public pool changes
            by 0.
          </p>
          {decision.state === "blocked" ? (
            <p>Preview blocked by policy.</p>
          ) : tags ? (
            <>
              <b>Unsigned ARM preview</b>
              <p>
                {tags.commitments.length} commitments · {tags.nullifiers.length}{" "}
                {tags.nullifiers.length === 1 ? "nullifier" : "nullifiers"}
              </p>
              <details>
                <summary>Inspect public tags</summary>
                {tags.commitments.map((t) => (
                  <code key={t}>Commitment {t}</code>
                ))}
                {tags.nullifiers.map((t) => (
                  <code key={t}>Nullifier {t}</code>
                ))}
              </details>
              <p>Local draft only. Final tags may change.</p>
            </>
          ) : (
            <p>
              {preview?.key === key ? "Draft unavailable." : "Compiling draft…"}
            </p>
          )}
        </section>
      </div>
    </section>
  );
}
