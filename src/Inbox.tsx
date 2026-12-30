import { RequestQR, fromLink } from "./RequestQR";
import { useState, useEffect, useRef } from "react";
import { type DeskProps } from "./Contacts";
import { type Policy, assess } from "./guardrails";
import {
  createIntent,
  parseIntent,
  review,
  logEvent,
  type Event,
  type Intent,
} from "./intents";
import { save } from "./SecurityPanels";
import { envelope } from "./note";
import { phrase } from "./phrase";
import { short } from "./Panels";

const used = (id: string) => "anomapay-agent-desk.paid." + id;
export function Inbox({
  contacts,
  policy,
  team,
  entries,
  busy,
  run,
  change,
  events,
  log,
}: DeskProps & {
  change: (p: Policy) => void;
  events: Event[];
  log: (event: Event) => void;
}) {
  const [sentence, type] = useState("");
  const panel = useRef<HTMLDetailsElement>(null);
  const [raw, write] = useState(""),
    [message, say] = useState(""),
    [contact, choose] = useState("");
  useEffect(() => {
    const load = () => {
      if (!location.hash.startsWith("#request=")) return;
      const body = fromLink(location.hash);
      write(body);
      say(
        body
          ? "Imported request. Check the full address before adding a contact."
          : "Invalid request link.",
      );
      history.replaceState(null, "", location.pathname + location.search);
      if (panel.current) panel.current.open = true;
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);
  const chosen = contacts.find((c) => c.address === contact) ?? contacts[0];
  const rules = (r: Intent) => {
    const worker = contacts.find((c) => c.address === r.recipient)?.name;
    const batch = [
      {
        worker: worker ?? "Unknown",
        address: r.recipient,
        task: r.purpose,
        amount: Number(r.amount),
      },
    ];
    const desk = assess(policy, batch, team, entries);
    const result = review(r, events, policy);
    const checks = {
      ...result.checks,
      unspent: !localStorage.getItem(used(r.id)),
      allowlist: !!worker && policy.allowed.includes(r.recipient),
      budget: desk.state !== "blocked",
    };
    return {
      r,
      batch,
      checks,
      split: result.split || desk.reason.startsWith("Split"),
      ok: Object.values(checks).every(Boolean),
    };
  };
  let item: ReturnType<typeof rules> | undefined;
  try {
    if (raw) item = rules(parseIntent(JSON.parse(raw)));
  } catch {
    /* Show only a generic validation error. */
  }
  async function decide(yes: boolean) {
    if (!yes) return recordDecision(false);
    try {
      // Request a non-blocking, origin-wide lock so two tabs cannot accept one ID.
      const { id } = parseIntent(JSON.parse(raw));
      if (!navigator.locks)
        return say(
          "This browser cannot lock requests. Approval is unavailable.",
        );
      await navigator.locks.request(
        used(id),
        { ifAvailable: true },
        async (lock) => {
          if (!lock) return say("Request under review in another tab.");
          await recordDecision(true);
        },
      );
    } catch {
      say("Request unavailable or invalid.");
    }
  }
  async function recordDecision(yes: boolean) {
    try {
      const { r, ok, batch, split } = rules(parseIntent(JSON.parse(raw)));
      if (!yes) {
        log(logEvent(r, "rejected", "Human rejected"));
        write("");
        say("Request rejected.");
        return;
      }
      if (!ok) {
        log(logEvent(r, "blocked", "Policy check failed"));
        say("Blocked by policy.");
        return;
      }
      // Reserve the ID before any asynchronous compilation.
      localStorage.setItem(used(r.id), "reserved");
      if (!(await run({ kind: "Payout", jobs: batch }, batch))) {
        localStorage.removeItem(used(r.id));
        say("No payment made.");
        return;
      }
      localStorage.setItem(used(r.id), "paid");
      log(logEvent(r, "approved", split ? "Split reviewed" : "Human approved"));
      say("Approved · local simulation only.");
    } catch {
      say("Request unavailable or invalid.");
    }
  }
  return (
    <details className="card tools" ref={panel}>
      <summary>Agent inbox · review requests</summary>
      <p>
        English or Chinese · local rules only, no AI. Review the resulting draft
        before approval.
      </p>
      <div className="toolrow">
        <input
          aria-label="Payment instruction"
          placeholder="pay Research 25 for the report"
          maxLength={180}
          value={sentence}
          onChange={(e) => type(e.target.value)}
        />
        <button
          disabled={busy}
          onClick={() => {
            try {
              write(JSON.stringify(phrase(sentence, contacts), null, 2));
              say("Unsigned draft. Confirm recipient, amount and purpose.");
            } catch {
              write("");
              say("Check the contact and use the example sentence format.");
            }
          }}
        >
          Draft request
        </button>
      </div>
      <p>
        Paste a v1 request or load a signed Research example. Nothing runs
        without human approval.
      </p>
      <div className="toolrow">
        <button
          disabled={busy}
          onClick={() => {
            write(
              JSON.stringify(
                createIntent(
                  team.Research.address,
                  "25",
                  "Research report",
                  undefined,
                  team.Research.keys,
                ),
                null,
                2,
              ),
            );
            say("");
          }}
        >
          Load sample request
        </button>
        <button
          disabled={!events.length}
          onClick={() =>
            save(JSON.stringify({ ...envelope, events }, null, 2), "decisions")
          }
        >
          Export decisions
        </button>
      </div>
      <details>
        <summary>Authorization &amp; recipient limits</summary>
        <label>
          Authorization ends (local time)
          <input
            type="datetime-local"
            value={
              policy.until === undefined
                ? ""
                : new Date(
                    policy.until -
                      new Date(policy.until).getTimezoneOffset() * 60000,
                  )
                    .toISOString()
                    .slice(0, 16)
            }
            disabled={busy}
            onChange={(e) =>
              change({
                ...policy,
                until: e.target.value
                  ? new Date(e.target.value).getTime()
                  : undefined,
              })
            }
          />
        </label>
        {chosen && (
          <div className="toolrow">
            <select
              aria-label="Policy recipient"
              value={chosen.address}
              onChange={(e) => choose(e.target.value)}
            >
              {contacts.map((c) => (
                <option key={c.address} value={c.address}>
                  {c.name}
                </option>
              ))}
            </select>
            <label>
              Recipient cap{" "}
              <input
                type="number"
                disabled={busy}
                min={0}
                max={1000000}
                value={policy.caps?.[chosen.address] ?? policy.daily}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isSafeInteger(n) && n >= 0 && n <= 1000000)
                    change({
                      ...policy,
                      caps: { ...policy.caps, [chosen.address]: n },
                    });
                }}
              />
            </label>
          </div>
        )}
        <p>
          Same recipient within 60 seconds above the approval threshold triggers
          split review.
        </p>
      </details>
      <textarea
        aria-label="Payment request"
        maxLength={4096}
        spellCheck={false}
        value={raw}
        onChange={(e) => {
          write(e.target.value);
          say("");
        }}
      />
      {item ? (
        <>
          <b>
            {item.batch[0].worker} · {item.r.amount} demo USDT ·{" "}
            {item.r.signature ? "Signed" : "Unsigned"}
          </b>
          <p>
            {item.r.purpose} · {short(item.r.recipient)}
          </p>
          <RequestQR key={raw} request={item.r} />
          <div className="badges">
            {Object.entries(item.checks).map(([k, v]) => (
              <span key={k} className={v ? "positive" : "danger"}>
                {k} {v ? "✓" : "×"}
              </span>
            ))}
          </div>
          <p>
            {new Date(item.r.expires).toLocaleString()} · expires in local time
            · {item.r.id}
          </p>
          {item.split && (
            <p className="danger">
              Possible split payment. Review the combined amount.
            </p>
          )}
          <div className="actions">
            <button
              className="primary"
              disabled={!item.ok || busy}
              onClick={() => decide(true)}
            >
              Approve request
            </button>
            <button disabled={busy} onClick={() => decide(false)}>
              Reject request
            </button>
          </div>
        </>
      ) : (
        raw && (
          <p className="danger">
            Invalid request, signature or policy settings.
          </p>
        )
      )}
      <p role="status">{message}</p>
    </details>
  );
}
