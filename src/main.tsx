import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Check,
  ChevronRight,
  CircleHelp,
  Fingerprint,
  LockKeyhole,
  Pause,
  Play,
  RotateCcw,
  Wallet,
  FileCheck2,
  Eye,
} from "lucide-react";
import { aesDecrypt } from "@anomaorg/anoma-app-sdk";
import {
  initialize,
  identities,
  identity,
  compile,
  wallet,
  type Result,
  type Request,
} from "./arm";
import {
  roles,
  workers,
  initialGrant,
  privateView,
  type Role,
  type Worker,
  type Grant,
} from "./ledger";
import { Avatar, Flow } from "./Art";
import {
  Dialog,
  Directory,
  Live,
  Reality,
  Lens,
  Compilation,
  short,
} from "./Panels";
import "./style.css";

const boss = "Boss Agent";
const steps = ["Shield deposit", "Private payout", "Withdraw"];

const defaults = workers.map((worker, i) => ({
  worker,
  task: ["Market research", "Executive summary", "Report translation"][i],
  amount: 30 - 10 * i,
  active: true,
}));
const mode = new URLSearchParams(location.search).get("demo");
const titles = {
  directory: "Agent identities",
  reality: "Real vs simulated",
  live: "Live Mode",
};
const info = "Placeholder addresses for local compilation";
function Amount({
  amount,
  set,
  disabled,
}: {
  amount: number;
  set: (n: number) => void;
  disabled: boolean;
}) {
  return (
    <label className="amount">
      <input
        type="number"
        aria-label="Amount"
        disabled={disabled}
        min="1"
        max="1000000"
        value={Number.isNaN(amount) ? "" : amount}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
      <span>
        <i>₮</i> demo USDT
      </span>
    </label>
  );
}
function App() {
  const [team, setTeam] = useState(identities);
  const [role, setRole] = useState<Role>(boss);
  const [dialog, open] = useState<keyof typeof titles | null>(null);
  const [grant, share] = useState<Grant>(initialGrant);
  const [deposit, fund] = useState(100),
    [withdraw, take] = useState(10);
  const [jobs, edit] = useState(defaults);
  const [history, record] = useState<Result[]>([]);
  const [step, focus] = useState(0);
  const [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const [receipt, reveal] = useState("");
  const [auto, play] = useState(mode === "auto");
  const [tick, advance] = useState(0);
  const entries = history.map((r) => r.entry);
  const mine = history.filter((r) => r.owner === role);
  const view = privateView(entries, role, grant);
  const paid = entries.some((e) => e.kind === "Payout");
  const selected = jobs.filter((j) => j.active);
  const done = history.some((r) => r.entry.kind === "Withdraw");
  function switchRole(r: Role) {
    setRole(r);
    reveal("");
    fail("");
    open(null);
    focus(r === boss ? (history.length ? 1 : 0) : 2);
  }
  function reset(start = false) {
    setTeam(identities());
    record([]);
    share(initialGrant);
    switchRole(boss);
    focus(0);
    fund(100);
    take(10);
    edit(defaults);
    play(start);
    advance(0);
  }
  async function run(req: Request) {
    fail("");
    lock(true);
    if (!auto) advance(0);
    try {
      const res = await compile(team, history, req);
      record([...history, res]);
      if (req.kind === "Shield") focus(1);
      if (req.kind === "Payout") focus(2);
      return true;
    } catch (e) {
      play(false);
      const message = e instanceof Error ? e.message : "";
      fail(
        /^(Use whole|Enter a task|Insufficient|Invalid worker|Select at least)/.test(
          message,
        )
          ? message
          : "Local compilation failed. No balance changed. Reset to try again.",
      );
      return false;
    } finally {
      lock(false);
    }
  }
  async function decrypt(worker: Worker, encrypted: string) {
    try {
      reveal(await aesDecrypt(team[worker].keys.storageKey, encrypted));
    } catch {
      fail("Unable to open this receipt.");
    }
  }
  useEffect(() => {
    if (!auto || dialog || busy) return;
    const id = setTimeout(
      async () => {
        if (tick === 0) await run({ kind: "Shield", amount: 100 });
        if (tick === 1) await run({ kind: "Payout", jobs: defaults });
        if (tick === 2) share({ totals: true, items: [] });
        if (tick === 3) switchRole("Research");
        if (tick === 4 && view.type === "worker")
          await decrypt("Research", view.items[0].encrypted);
        if (tick === 5)
          await run({ kind: "Withdraw", worker: "Research", amount: 10 });
        if (tick === 6) switchRole("Summary");
        if (tick === 7) switchRole("Translation");
        if (tick === 8) switchRole("External Observer");
        if (tick === 9) switchRole("Auditor");
        if (tick === 10) {
          switchRole("External Observer");
          play(false);
        }
        advance(tick + 1);
      },
      tick === 0 ? 1600 : 2800,
    );
    return () => clearTimeout(id);
  }, [tick, auto, busy, dialog]);
  const clean =
    history.length === 0 &&
    role === boss &&
    jobs === defaults &&
    deposit === 100;
  const running = busy || auto;

  const showResult = (i: number) => mine[i] && <Compilation r={mine[i]} />;
  function selectStep(i: number) {
    advance(0);
    if (i === 2 && view.type === "boss" && view.items.length) {
      switchRole(view.items[0].worker);
      return;
    }
    if (i < 2 && role !== boss) switchRole(boss);
    focus(i);
    fail("");
  }
  return (
    <>
      <nav>
        <div className="wrap">
          <div className="brand">
            <img src="./favicon.svg" alt="" />
            AnomaPay <span>Agent Desk</span>
          </div>
          <span className="status">
            <i />
            Local Crypto + Simulated Shielded Ledger
          </span>
          <button className="subtle" onClick={() => open("reality")}>
            <CircleHelp /> Real vs simulated
          </button>
          <button
            className="subtle"
            role="switch"
            aria-checked={dialog === "live"}
            onClick={() => open("live")}
          >
            Live Mode <span className="toggle" />
          </button>
        </div>
      </nav>
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>Settlement desk</h1>
            <p>Explore who sees what when AI agents get paid privately.</p>
          </div>
          <div className="actions">
            <button disabled={busy} onClick={() => reset()}>
              <RotateCcw /> Reset
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                auto
                  ? play(false)
                  : tick > 0 && tick < 11
                    ? play(true)
                    : clean
                      ? play(true)
                      : reset(true)
              }
            >
              {auto ? <Pause /> : <Play fill="currentColor" />}
              {auto
                ? "Pause demo"
                : tick > 0 && tick < 11
                  ? "Resume demo"
                  : tick === 11
                    ? "Replay demo"
                    : clean
                      ? "Play demo"
                      : "Restart & play"}
            </button>
          </div>
        </div>
        <div className="roles card">
          <small>View as</small>
          {roles.map((r) => (
            <button
              key={r}
              disabled={busy}
              aria-pressed={role === r}
              onClick={() => {
                play(false);
                advance(0);
                switchRole(r);
              }}
            >
              <Avatar role={r} />
              {r}
            </button>
          ))}
        </div>
        <div className="grid">
          <div className="stack">
            <article className="card">
              {(view.type === "boss" ||
                (view.type === "worker" && view.items.length > 0)) && (
                <div className="steps">
                  {steps.map((s, i) => {
                    const complete =
                      i === 0
                        ? history.length > 0
                        : i === 1
                          ? paid
                          : role === boss
                            ? false
                            : mine.length > 0;
                    return (
                      <button
                        key={s}
                        aria-current={step === i ? "step" : undefined}
                        disabled={
                          running ||
                          (i === 1 && !history.length) ||
                          (i === 2 && !paid)
                        }
                        onClick={() => selectStep(i)}
                      >
                        <i className={complete ? "done" : ""}>
                          {complete ? <Check /> : i + 1}
                        </i>
                        {s}
                        {i !== 2 && <ChevronRight />}
                      </button>
                    );
                  })}
                </div>
              )}
              {view.type === "boss" && (
                <>
                  <Flow step={step} />
                  <div className="body">
                    {step === 0 ? (
                      <>
                        <h2>Shield deposit</h2>
                        <p>
                          Move demo USDT from the Boss Agent’s public wallet
                          into a private note.
                        </p>
                        <div className="line">
                          <span className="inline">
                            <Wallet /> Boss EVM wallet
                          </span>
                          <code title={wallet(boss)}>
                            {short(wallet(boss))}
                          </code>
                        </div>
                        {!history.length ? (
                          <>
                            <label className="caption">Deposit amount</label>
                            <div className="form">
                              <Amount
                                disabled={running}
                                amount={deposit}
                                set={fund}
                              />
                              <button
                                className="primary"
                                disabled={running}
                                onClick={() =>
                                  run({ kind: "Shield", amount: deposit })
                                }
                              >
                                Shield funds <ArrowRight />
                              </button>
                            </div>
                            <p className="hint">
                              Permit2 placeholder signature · Demo funds have no
                              value.
                            </p>
                          </>
                        ) : (
                          <>
                            <button
                              className="primary"
                              disabled={running}
                              onClick={() => focus(1)}
                            >
                              View payout <ArrowRight />
                            </button>
                            {showResult(0)}
                          </>
                        )}
                      </>
                    ) : step === 1 ? (
                      <>
                        <h2>Private agent payout</h2>
                        {!paid ? (
                          <>
                            <p>
                              Select completed tasks for a client research
                              report. Workers receive separate notes.
                            </p>
                            {jobs.map((job, i) => {
                              const change = (patch: Partial<typeof job>) =>
                                edit(
                                  jobs.map((j, k) =>
                                    k === i ? { ...j, ...patch } : j,
                                  ),
                                );
                              return (
                                <div className="job" key={job.worker}>
                                  <label>
                                    <input
                                      type="checkbox"
                                      checked={job.active}
                                      disabled={running}
                                      onChange={() =>
                                        change({ active: !job.active })
                                      }
                                    />
                                    <Avatar role={job.worker} />
                                    {job.worker}
                                  </label>
                                  <input
                                    aria-label={job.worker + " task"}
                                    maxLength={64}
                                    value={job.task}
                                    disabled={!job.active || running}
                                    onChange={(e) =>
                                      change({ task: e.target.value })
                                    }
                                  />
                                  <input
                                    aria-label={job.worker + " amount"}
                                    type="number"
                                    min="1"
                                    disabled={!job.active || running}
                                    value={isNaN(job.amount) ? "" : job.amount}
                                    onChange={(e) =>
                                      change({ amount: e.target.valueAsNumber })
                                    }
                                  />
                                </div>
                              );
                            })}
                            <div className="line">
                              Total / available{" "}
                              <b>
                                {selected.reduce(
                                  (n, j) => n + (j.amount || 0),
                                  0,
                                )}{" "}
                                / {view.balance} demo USDT
                              </b>
                            </div>
                            <button
                              className="primary"
                              disabled={running}
                              onClick={() =>
                                run({ kind: "Payout", jobs: selected })
                              }
                            >
                              Pay privately <ArrowRight />
                            </button>
                            {showResult(0)}
                          </>
                        ) : (
                          <>
                            <p>
                              Payments compiled. Change held by Boss Agent ·{" "}
                              {view.balance} demo USDT.
                            </p>
                            {showResult(1)}
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <h2>Choose a worker to withdraw</h2>
                        <p>
                          Switch to a paid worker’s view to inspect their
                          receipt and withdraw earnings.
                        </p>
                        <div className="actions">
                          {view.items.map((p) => (
                            <button
                              aria-label={"Withdraw as " + p.worker}
                              disabled={running}
                              key={p.worker}
                              onClick={() => {
                                advance(0);
                                switchRole(p.worker);
                              }}
                            >
                              <Avatar role={p.worker} />
                              {p.worker}
                              <ArrowRight />
                            </button>
                          ))}
                        </div>
                        {showResult(1)}
                      </>
                    )}
                    {paid && (
                      <section className="grants">
                        <h3>
                          <FileCheck2 /> Share with auditor
                        </h3>
                        <p>Only checked items appear in the auditor view.</p>
                        <label>
                          <input
                            type="checkbox"
                            checked={grant.totals}
                            disabled={running}
                            onChange={() =>
                              share({ ...grant, totals: !grant.totals })
                            }
                          />{" "}
                          Total and count
                        </label>
                        {view.items.map((p, i) => (
                          <label key={i}>
                            <input
                              type="checkbox"
                              disabled={running}
                              checked={grant.items.includes(i)}
                              onChange={() =>
                                share({
                                  ...grant,
                                  items: grant.items.includes(i)
                                    ? grant.items.filter((k) => k !== i)
                                    : [...grant.items, i],
                                })
                              }
                            />
                            {p.worker} · {p.task} · {p.amount} demo USDT
                          </label>
                        ))}
                      </section>
                    )}
                  </div>
                </>
              )}
              {view.type === "worker" && (
                <>
                  <Flow step={2} />
                  <div className="body">
                    <h2>{role} earnings</h2>
                    {!view.items.length ? (
                      <p>
                        No earnings yet. Switch to Boss Agent to run the
                        settlement.
                      </p>
                    ) : (
                      <>
                        <div className="line">
                          {view.items[0].task}
                          <b>{view.items[0].amount} demo USDT</b>
                        </div>
                        <button
                          onClick={() =>
                            receipt
                              ? reveal("")
                              : decrypt(role as Worker, view.items[0].encrypted)
                          }
                        >
                          <LockKeyhole />
                          {receipt ? "Hide receipt" : "Decrypt receipt"}
                        </button>
                        {receipt && <p className="positive">{receipt}</p>}
                        <h3>Unshield / Withdraw</h3>
                        <p>
                          The destination and amount become public. Any change
                          stays private.
                        </p>
                        <code>{wallet(role as Worker)}</code>
                        {view.balance > 0 && (
                          <div className="form">
                            <Amount
                              disabled={running}
                              amount={withdraw}
                              set={take}
                            />
                            <button
                              className="primary"
                              disabled={running}
                              onClick={() =>
                                run({
                                  kind: "Withdraw",
                                  worker: role as Worker,
                                  amount: withdraw,
                                })
                              }
                            >
                              Withdraw funds <ArrowRight />
                            </button>
                          </div>
                        )}
                        {mine
                          .slice()
                          .reverse()
                          .map((r, i) => (
                            <Compilation r={r} key={i} />
                          ))}
                      </>
                    )}
                  </div>
                </>
              )}
              {view.type === "observer" && (
                <div className="body">
                  <h2>
                    <Eye /> Public activity
                  </h2>
                  <p>
                    Open an event to inspect public commitments and nullifiers.
                    Ownership stays hidden.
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
              )}
              {view.type === "audit" && (
                <div className="body">
                  <h2>
                    <FileCheck2 /> Auditor disclosures
                  </h2>
                  <p>Only the details released by Boss Agent appear here.</p>
                  {view.totals ? (
                    <h3>
                      {view.totals.count} payments · {view.totals.total} demo
                      USDT
                    </h3>
                  ) : (
                    <p>Totals withheld.</p>
                  )}
                  {view.items.length ? (
                    view.items.map((p) => (
                      <div className="line" key={p.worker}>
                        {p.worker} · {p.task}
                        <b>{p.amount} demo USDT</b>
                      </div>
                    ))
                  ) : (
                    <p>No individual payments shared.</p>
                  )}
                </div>
              )}
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
            </article>
            {role === boss && (
              <button
                className="card directory"
                disabled={running}
                onClick={() => open("directory")}
              >
                <Fingerprint />
                Agent identities <span>4 Pay Addresses</span>
                <ChevronRight />
              </button>
            )}
            {role !== boss && view.type === "worker" && (
              <details className="card body">
                <summary>
                  My Pay Address · {short(team[role as Worker].address)}
                </summary>
                <code>{team[role as Worker].address}</code>
              </details>
            )}
          </div>
          <Lens entries={entries} role={role} grant={grant} />
        </div>
        <footer>
          <p>{info} · BSC 56 (offline) · No submission.</p>
          <p>
            Independent hackathon entry, not affiliated with Anoma or BNB Chain.
            Demo funds have no value.
          </p>
          <p>
            Built with AI assistance (OpenAI Codex), as welcomed by the track.
          </p>
          <a href="https://docs.anoma.net/anoma-pay-introduction">
            AnomaPay docs
          </a>
          <a href="https://docs.anoma.net/anoma-pay-privacy-guarantees">
            Privacy guarantees
          </a>
          <a href="https://github.com/mumuAP/anomapay-agent-desk">GitHub</a>
        </footer>
      </main>
      {dialog && (
        <Dialog title={titles[dialog]} close={() => open(null)}>
          {dialog === "directory" ? (
            <Directory
              team={team}
              locked={history.length > 0}
              regenerate={(a) => setTeam({ ...team, [a]: identity() })}
            />
          ) : dialog === "reality" ? (
            <Reality />
          ) : (
            <Live results={mine} />
          )}
        </Dialog>
      )}
      {tick === 11 && done && (
        <div className="toast" role="status">
          <Check /> Demo complete
        </div>
      )}
    </>
  );
}
initialize()
  .then(() => createRoot(document.getElementById("root")!).render(<App />))
  .catch(() => {
    document.getElementById("root")!.textContent =
      "Unable to initialize AnomaPay WASM. Reload over HTTPS or localhost.";
  });
