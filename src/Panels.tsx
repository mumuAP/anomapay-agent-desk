import { useRef, useState, useEffect, type ReactNode } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Eye,
  Fingerprint,
  Globe,
  LockKeyhole,
  RotateCw,
  X,
  ScanEye,
  ShieldCheck,
} from "lucide-react";
import * as sdk from "@anomaorg/anoma-app-sdk";
import {
  agents,
  type Agent,
  type Entry,
  type Role,
  type Grant,
  privateView,
  publicView,
} from "./ledger";
import { identities, type Result } from "./arm";
import { Avatar } from "./Art";

export const short = (s: string) => s.slice(0, 10) + "…" + s.slice(-6);
type Team = ReturnType<typeof identities>;
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    el.current?.showModal();
  }, []);
  return (
    <dialog
      ref={el}
      onCancel={close}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="modal">
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
import { BackupPanel, LiveCheck } from "./SecurityPanels";
export function Directory({
  replace,
  team,
  regenerate,
  locked,
}: {
  team: Team;
  replace: (t: Team) => void;
  regenerate: (a: Agent) => void;
  locked: boolean;
}) {
  const [value, set] = useState(team["Boss Agent"].address);
  const [copied, copy] = useState("");
  const [derived, show] = useState<string[]>([]);
  const valid = sdk.isValidPayAddress(value);
  function derive() {
    const seed = crypto.getRandomValues(new Uint8Array(32));
    const make = () =>
      sdk.getPayAddressFromKeyring(sdk.createUserKeyringFromIkm(seed, "desk"));
    show([make(), make()]);
  }
  return (
    <>
      <p>
        Only public Pay Addresses appear below. Reset the round to rotate
        identities after a deposit.
      </p>
      <BackupPanel
        team={team}
        locked={locked}
        replace={(t) => {
          replace(t);
          copy("");
          set(t["Boss Agent"].address);
          show([]);
        }}
      />
      {agents.map((a) => (
        <div className="identity" key={a}>
          <div className="row">
            <Avatar role={a} />
            <b>{a}</b>
            <button className="link" onClick={() => set(team[a].address)}>
              Check
            </button>
            <button
              title={"Copy " + a}
              aria-label={"Copy " + a}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(team[a].address);
                  copy(a);
                } catch {
                  copy("failed");
                }
              }}
            >
              {copied === a ? <Check /> : <Copy />}
            </button>
            <button
              disabled={locked}
              title={"Regenerate " + a}
              aria-label={"Regenerate " + a}
              onClick={() => {
                regenerate(a);
                copy("");
                set("");
              }}
            >
              <RotateCw />
            </button>
          </div>
          <details>
            <summary>
              <code>{short(team[a].address)}</code>
            </summary>
            <code>{team[a].address}</code>
          </details>
        </div>
      ))}
      {copied === "failed" && (
        <p>Select the expanded address to copy it manually.</p>
      )}
      <h3>
        <Fingerprint /> Pay Address checker
      </h3>
      <textarea
        aria-label="Pay Address"
        spellCheck={false}
        placeholder="Paste a public Pay Address"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <div className="row">
        <b className={valid ? "positive" : "negative"}>
          {valid ? "Valid Pay Address" : "Invalid Pay Address"}
        </b>
        <button
          disabled={!value}
          onClick={() =>
            set(value.slice(0, -1) + (value.endsWith("1") ? "2" : "1"))
          }
        >
          Tamper one character
        </button>
      </div>
      {valid &&
        Object.entries(sdk.decodePayAddress(value)).map(([k, v]) => (
          <div className="line" key={k}>
            {k}
            <code>
              {short(
                Array.from(v, (b) => b.toString(16).padStart(2, "0")).join(""),
              )}
            </code>
          </div>
        ))}
      <h3>Repeatable seed demo</h3>
      <p>
        Generate one temporary random input. Derive twice with the same salt,
        without displaying the seed.
      </p>
      <button onClick={derive}>Generate from seed</button>
      {derived.length > 0 && (
        <p>
          {derived[0] === derived[1] ? "Addresses match" : "Mismatch"} ·{" "}
          {derived.map(short).join(" = ")}
        </p>
      )}
    </>
  );
}
export function Reality() {
  return (
    <>
      <div className="compare">
        <section>
          <h3>
            <ShieldCheck /> Real · in this tab
          </h3>
          <p>SDK keys and Pay Addresses, checksum validation and decoding.</p>
          <p>
            Rust-WASM mint, transfer and unwrap resources, commitments and
            nullifiers. Spend signatures for payouts and withdrawals.
          </p>
          <p>Worker receipts protected with AES.</p>
        </section>
        <section>
          <h3>
            <Globe /> Simulated
          </h3>
          <p>Agent tasks, balances, public activity and role-based views.</p>
          <p>Demo USDT, placeholder contracts and deposit Permit2 signature.</p>
          <p>No wallet, proofs, network submission or backend connection.</p>
        </section>
      </div>
      <p>
        All roles share this tab. Switching roles demonstrates visibility,
        without authenticating users. Timing and amounts can link public edges.
        A real proving service can see submitted witness data.
      </p>
    </>
  );
}
function DownloadButton({ r }: { r: Result }) {
  return (
    <a
      className="button"
      download={r.entry.kind + "-parameters-redacted.json"}
      href={"data:application/json;charset=utf-8," + encodeURIComponent(r.json)}
    >
      <Download /> Download Parameters JSON
    </a>
  );
}
export function Live({ results }: { results: Result[] }) {
  return (
    <>
      <h3>Submission unavailable</h3>
      <LiveCheck />
      <p>
        Live Mode requires Heliax credentials for the AnomaPay backend, indexer
        and Envio. This build has no live connector and never accepts
        credentials.
      </p>
      <p>
        In a live client, Parameters would be sent for proving after replacing
        demo settings and obtaining valid authorizations. These inspection
        copies omit secret nullifier keys and cannot be submitted. They contain
        private payment details.
      </p>
      {results.length ? (
        results.map((r, i) => (
          <div className="line" key={i}>
            {r.entry.kind}
            <DownloadButton r={r} />
          </div>
        ))
      ) : (
        <p>No compilations for this role yet.</p>
      )}
    </>
  );
}
export function Compilation({ r }: { r: Result }) {
  return (
    <section className="result">
      <h3>
        <Check /> {r.entry.kind} compiled locally{" "}
        <small>{r.ms.toFixed(1)} ms</small>
      </h3>
      <div className="line">
        Consumed / created resources{" "}
        <b>
          {r.entry.nullifiers.length} / {r.entry.commitments.length}
        </b>
      </div>
      <div className="line">
        Authorization <b>{r.signed ? "Signed" : "Permit2 placeholder only"}</b>
      </div>
      {r.unwrap && <p>Includes one ephemeral unwrap resource.</p>}
      <Tags e={r.entry} />
      <details>
        <summary>Parameters JSON · secrets removed</summary>
        <p>
          Contains payment details. Inspection only. The secret nullifier key is
          omitted.
        </p>
        <DownloadButton r={r} />
        <pre>{r.json}</pre>
      </details>
      <p>
        Compiled locally with the Anoma Resource Machine (Rust-WASM). Not
        submitted to any network.
      </p>
    </section>
  );
}
function Tags({ e }: { e: Pick<Entry, "commitments" | "nullifiers"> }) {
  return (
    <>
      {[
        ...e.commitments.map((t) => ["Commitment", t]),
        ...e.nullifiers.map((t) => ["Nullifier", t]),
      ].map(([label, t]) => (
        <details key={t}>
          <summary>
            {label} <code>{short(t)}</code>
          </summary>
          <code>{t}</code>
        </details>
      ))}
    </>
  );
}
export function Lens({
  entries,
  role,
  grant,
}: {
  entries: Entry[];
  role: Role;
  grant: Grant;
}) {
  const pub = publicView(entries),
    view = privateView(entries, role, grant);
  return (
    <aside className="card lens">
      <header>
        <h2>
          <ScanEye /> Privacy lens
        </h2>
        <small className="sync">In sync</small>
      </header>
      {view.type !== "audit" && (
        <section className="orange">
          <h3>
            <Globe /> Public chain <small>Observer</small>
          </h3>
          <div className="line">
            Shielded pool <b>{pub.pool} demo USDT</b>
          </div>
          {!entries.length && (
            <p>
              Deposit and withdrawal amounts, addresses and times are public.
            </p>
          )}
          {pub.history.map((e, i) => (
            <details key={i}>
              <summary>
                {e.kind === "Shielded activity"
                  ? "Internal payment · details hidden"
                  : e.kind + " · " + e.amount + " demo USDT"}
              </summary>
              <code>{e.time}</code>
              {"address" in e && <code>{e.address}</code>}
              <Tags e={e} />
            </details>
          ))}
          <div className="line">
            Internal payments{" "}
            <b>
              <LockKeyhole /> Hidden
            </b>
          </div>
        </section>
      )}
      <section className="purple">
        <h3>
          <LockKeyhole /> {role}{" "}
          <small>
            {view.type === "observer"
              ? "Public only"
              : view.type === "audit"
                ? "Shared only"
                : "Private"}
          </small>
        </h3>
        {"balance" in view && (
          <div className="line">
            Your balance <b>{view.balance} demo USDT</b>
          </div>
        )}
        {view.type === "observer" ? (
          <p>No access to identities, internal amounts or receipts.</p>
        ) : view.type === "audit" ? (
          view.totals ? (
            <p>
              {view.totals.count} payments · {view.totals.total} demo USDT
              disclosed
            </p>
          ) : (
            <p>Totals withheld.</p>
          )
        ) : (
          <p>
            {view.type === "boss"
              ? "You see your payouts and change. Only workers can open their receipts."
              : "You see your income and receipts. Other workers’ earnings stay hidden."}
          </p>
        )}
        {view.type !== "observer" &&
          view.items.map((p, i) => (
            <div className="line" key={i}>
              {view.type === "worker" ? p.task : p.worker}
              <b>{p.amount} demo USDT</b>
            </div>
          ))}
      </section>
      <section className="plain">
        <h3>
          <Eye /> With public ERC-20
        </h3>
        <p>
          Anyone could see the sender, recipient and amount of every payment.
        </p>
        {view.type === "boss" &&
          view.items.map((p, i) => (
            <div className="line" key={i}>
              Boss → {p.worker}
              <b>{p.amount} demo USDT</b>
            </div>
          ))}
      </section>
      <a
        className="learn"
        href="https://docs.anoma.net/anoma-pay-privacy-guarantees"
        target="_blank"
        rel="noreferrer"
      >
        Explore privacy guarantees <ArrowUpRight />
      </a>
    </aside>
  );
}
