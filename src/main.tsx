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
} from "lucide-react";
import { aesDecrypt } from "@anomaorg/anoma-app-sdk";
import {
  initialize,
  identities,
  identity,
  type Team,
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
  type Payment,
} from "./ledger";
import { cmpAmount, parseAmount, sumAmounts } from "./amount";
import { manualPaymentList, type ManualPaymentRow } from "./paylist";
import { ManualPay } from "./ManualPay";
import type { Audience, Disclosure } from "./disclosure";
import { DisclosureWarning } from "./DisclosureGate";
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
import { Guardrails, Review, Diff } from "./PolicyPanel";
import {
  defaultsFor,
  snapshot,
  assess,
  type Policy,
  type Order,
} from "./guardrails";
import {
  refreshLimits,
  applyLimits,
  editLimits,
  charge,
  storageKey,
} from "./limits";
import { LocalArmAdapter, PolicyError } from "./settlement";
import { NoteExports, ReceiptExport, Verifier } from "./SecurityPanels";
import { issueKey } from "./receipts";
import "./style.css";
import "./controls.css";
import "./tools.css";
import { PublicActivity } from "./PublicActivity";
import { Batch } from "./Batch";
import { Edges } from "./Edges";
import { Inbox } from "./Inbox";
import type { Event as DecisionEvent } from "./intents";
import { Contacts, starter, type Contact } from "./Contacts";
const local = new LocalArmAdapter();
function newIssuer() {
  const issuer = issueKey();
  void issuer.catch(() => {});
  return issuer;
}

const boss = "Boss Agent";
const steps = ["Shield deposit", "Private payout", "Withdraw"];

const defaults = workers.map((worker, i) => ({
  worker,
  task: ["Market research", "Executive summary", "Report translation"][i],
  amount: String(30 - 10 * i),
  active: true,
}));
const mode = new URLSearchParams(location.search).get("demo");
const titles = {
  directory: "Agent identities",
  reality: "Real vs simulated",
  live: "Live Mode",
  verify: "Verify Receipt",
};
import { Network } from "./Network";
import { JudgeTour } from "./JudgeTour";
import { PoolEvidence } from "./PoolEvidence";
import { AdversarialLab } from "./AdversarialLab";
const info = "Local simulation · synthetic EVM wallets";
function Amount({
  amount,
  set,
  disabled,
}: {
  amount: string;
  set: (n: string) => void;
  disabled: boolean;
}) {
  return (
    <label className="amount">
      <input
        type="text"
        inputMode="decimal"
        aria-label="Amount"
        disabled={disabled}
        value={amount}
        onChange={(e) => set(e.target.value)}
      />
      <span>
        <i>₮</i> demo USDT
      </span>
    </label>
  );
}
function App() {
  const [events, setEvents] = useState<DecisionEvent[]>([]);
  const [team, setTeam] = useState(identities);

  const [contacts, setContacts] = useState<Contact[]>(() => starter(team));
  function updateContacts(next: Contact[]) {
    const added = next
      .filter((c) => !contacts.some((k) => k.address === c.address))
      .map((c) => c.address);
    setContacts(next);
    configure({
      ...policy,
      allowed: [
        ...policy.allowed.filter((a) => next.some((c) => c.address === a)),
        ...added,
      ],
    });
  }
  const [policy, configure] = useState(() => refreshLimits(defaultsFor(team)));
  const [pending, queue] = useState<Order[] | null>(null);
  const [notice, note] = useState("");
  const [more, compose] = useState(false);
  const [issuer, rotate] = useState(newIssuer);
  const [last, saveReceipt] = useState("");
  const [opened, mark] = useState(-1);
  const [role, setRole] = useState<Role>(boss);
  const [dialog, open] = useState<keyof typeof titles | null>(null);
  const [grant, share] = useState<Grant>(initialGrant);
  const [deposit, fund] = useState("100"),
    [withdraw, take] = useState("10");
  const [jobs, edit] = useState(defaults);
  const [audience, setAudience] = useState<Audience>("auditor");
  const [disclosures, setDisclosures] = useState<Record<string, Disclosure[]>>(
    {},
  );
  const [manual, setManual] = useState<{
    rows: ManualPaymentRow[];
    note: string;
  } | null>(null);
  const [history, record] = useState<Result[]>([]);
  const [step, focus] = useState(0);
  const [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const [receipt, reveal] = useState("");
  const [auto, play] = useState(mode === "auto" && !policy.paused);
  const [tick, advance] = useState(0);
  const entries = history.map((r) => r.entry);
  const mine = history.filter((r) => r.owner === role);
  const view = privateView(entries, role, grant);
  const paid = entries.some((e) => e.kind === "Payout");
  const selected = jobs.filter((j) => j.active);
  const draft = pending ?? snapshot(selected, team);
  const decision = assess(policy, draft, team, entries);
  const done = history.some((r) => r.entry.kind === "Withdraw");
  function switchRole(r: Role) {
    setRole(r);
    saveReceipt("");
    mark(-1);
    reveal("");
    fail("");
    open(null);
    focus(r === boss ? (history.length ? 1 : 0) : 2);
  }
  function reset(start = false) {
    const fresh = start ? { ...team, [boss]: identity() } : identities();
    setTeam(fresh);
    if (!start) setContacts(starter(fresh));
    configure(refreshLimits(start ? policy : defaultsFor(fresh)));
    queue(null);
    note("");
    compose(false);
    rotate(newIssuer());
    setEvents([]);
    record([]);
    share(initialGrant);
    switchRole(boss);
    focus(0);
    fund("100");
    take("10");
    edit(defaults);
    setDisclosures({});
    setManual(null);
    setAudience("auditor");
    play(start);
    advance(0);
  }
  function replaceTeam(next: Team) {
    setTeam(next);
    setContacts(starter(next));
    configure({
      ...policy,

      allowed: policy.allowed.filter((a) =>
        workers.some((w) => next[w].address === a),
      ),
    });
  }

  useEffect(() => {
    let timer: number;
    const sync = () => {
      configure((p) => refreshLimits(p));
      window.clearTimeout(timer);
      timer = window.setTimeout(sync, 86400000 - (Date.now() % 86400000) + 40);
    };
    const changed = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) sync();
    };
    sync();
    window.addEventListener("storage", changed);
    window.addEventListener("focus", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", changed);
      window.removeEventListener("focus", sync);
    };
  }, []);
  useEffect(() => {
    if (policy.paused) {
      play(false);
      advance(0);
    }
  }, [policy.paused]);
  function updatePolicy(next: Policy) {
    fail("");
    note("");
    if (next.paused === policy.paused && Object.is(next.daily, policy.daily)) {
      configure(next);
      return;
    }
    try {
      const data = editLimits(window.localStorage, {
        paused: next.paused !== policy.paused ? next.paused : undefined,
        daily: next.daily !== policy.daily ? next.daily : undefined,
      });
      const saved = applyLimits(next, data);
      configure(
        next.daily !== policy.daily ? { ...saved, daily: next.daily } : saved,
      );
    } catch {
      configure({ ...policy, storageError: true, paused: true });
    }
  }
  function preset() {
    const w =
      workers.find((w) => policy.allowed.includes(team[w].address)) ??
      "Research";
    const sample = {
      worker: w,
      task: "Expedited research",
      amount: sumAmounts([policy.threshold, 1]),
    };
    const bad = { ...sample, amount: "1" };
    const denied = assess(
      policy,
      [{ ...bad, address: team[boss].address }],
      team,
      entries,
    );
    const limit = assess(
      policy,
      snapshot([{ ...bad, amount: sumAmounts([policy.cap, 1]) }], team),
      team,
      entries,
    );
    note("Address test · " + denied.reason + " Limit test · " + limit.reason);
    const request = snapshot([sample], team);
    const check = assess(policy, request, team, entries);
    if (check.state === "review") {
      queue(request);
      fail("");
    } else fail(check.reason);
  }
  async function run(req: Request, approved?: Order[]) {
    fail("");
    lock(true);
    if (!auto) advance(0);
    try {
      const current =
        req.kind === "Payout"
          ? refreshLimits(policy)
          : policy;
      if (req.kind === "Payout") configure(current);
      if (req.kind === "Payout" && !approved) {
        const orders = snapshot(req.jobs, team);
        const d = assess(
          current,
          orders,
          team,
          entries,
          new Date(),
          req.sender,
        );
        if (d.state === "review") {
          queue(orders);
          play(false);
          advance(0);
          return false;
        }
      }

      const res = await local.settle(team, history, req, current, approved);
      if (res.entry.kind === "Payout") {
        const amount = sumAmounts(res.entry.payments.map((p) => p.amount));
        try {
          const data = charge(window.localStorage, amount);
          configure(applyLimits(current, data));
        } catch {
          configure(refreshLimits(current));
          throw new PolicyError(
            "Could not apply the current daily budget. Check storage and limits. No funds moved.",
          );
        }
      }
      record([...history, res]);
      if (req.kind === "Shield") focus(1);
      if (req.kind === "Payout") {
        queue(null);
        note("");
        compose(false);
        share(initialGrant);
        saveReceipt("");
        focus(2);
        if (res.entry.kind === "Payout") {
          const list = await manualPaymentList(
            res.entry.payments.map((p: Payment) => ({
              worker: p.worker,
              address: p.address ?? "",
              amount: p.amount,
              asset: "USDT",
            })),
          );
          setManual({ rows: list.payments, note: list.note });
        }
      }
      return true;
    } catch (e) {
      play(false);
      advance(0);
      const message = e instanceof Error ? e.message : "";
      fail(
        e instanceof PolicyError ||
          /^(Use a |Use whole|Enter a task|Insufficient|Invalid worker|Select at least)/.test(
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
    lock(true);
    try {
      reveal(await aesDecrypt(team[worker].keys.storageKey, encrypted));
    } catch {
      fail("Unable to open this receipt.");
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    if (!auto || dialog || busy) return;
    const id = setTimeout(
      async () => {
        if (tick === 0 && !(await run({ kind: "Shield", amount: "100" }))) return;
        if (tick === 1 && !(await run({ kind: "Payout", jobs: selected })))
          return;
        if (tick === 2) share({ totals: true, items: [] });
        if (tick === 3) switchRole("Research");
        if (tick === 4 && view.type === "worker") {
          mark(0);
          await decrypt("Research", view.items[0].encrypted);
        }
        if (tick === 5)
          await run({ kind: "Withdraw", worker: "Research", amount: "10" });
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
    deposit === "100";
  const running = busy || auto;

  const showResult = (i: number) => mine[i] && <Compilation r={mine[i]} />;
  function selectStep(i: number) {
    advance(0);
    if (i === 2 && view.type === "boss" && view.items.length) {
      const first = view.items.find((p) =>
        workers.includes(p.worker as Worker),
      );
      if (first) switchRole(first.worker as Worker);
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
            <button disabled={busy} onClick={() => open("verify")}>
              <FileCheck2 /> Verify Receipt
            </button>
            <button disabled={busy} onClick={() => reset()}>
              <RotateCcw /> Reset
            </button>
            <button
              className="primary"
              disabled={busy || !!pending || policy.paused}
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
        <Network />
        <JudgeTour />
        <PoolEvidence />
        <AdversarialLab />
        <div className="grid">
          <div className="stack">
            {role === boss && (
              <Inbox
                key={"inbox-" + team[boss].address}
                sender={boss}
                team={team}
                contacts={contacts}
                entries={entries}
                busy={running || !!pending}
                run={run}
                policy={policy}
                change={updatePolicy}
                events={events}
                log={(e) => setEvents((old) => [...old, e])}
              />
            )}

            {(view.type === "boss" || view.type === "worker") && (
              <Contacts
                key={team[role as import("./ledger").Agent].address}
                sender={role as import("./ledger").Agent}
                team={team}
                contacts={contacts}
                entries={entries}
                busy={running || !!pending}
                policy={policy}
                run={run}
                update={updateContacts}
              />
            )}

            {role === boss && (
              <Batch
                key={"batch-" + team[boss].address}
                sender={boss}
                team={team}
                contacts={contacts}
                entries={entries}
                busy={running || !!pending}
                run={run}
                policy={policy}
              />
            )}
            <NoteExports
              key={role + mine.length}
              team={team}
              mine={mine}
              load={saveReceipt}
              audience={audience}
              setAudience={setAudience}
              history={disclosures[audience] ?? []}
              payments={
                view.type === "boss" || view.type === "worker" ? view.items : []
              }
              record={(who, item) =>
                setDisclosures((old) => ({
                  ...old,
                  [who]: [...(old[who] ?? []), item],
                }))
              }
            />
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
                            <Edges
                              entries={entries}
                              amount={deposit}
                              address={wallet(boss)}
                            />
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
                            {showResult(mine.length - 1)}
                          </>
                        )}
                      </>
                    ) : step === 1 ? (
                      <>
                        <h2>Private agent payout</h2>
                        {!paid || more ? (
                          <>
                            <p>
                              Select completed tasks for a client research
                              report. Workers receive separate notes.
                            </p>
                            <Guardrails
                              contacts={contacts}
                              team={team}
                              policy={policy}
                              set={updatePolicy}
                              history={history}
                              busy={busy}
                            />
                            {notice && <p className="demoNotice">{notice}</p>}
                            {pending ? (
                              <Review
                                orders={pending}
                                decision={decision}
                                busy={running}
                                approve={() =>
                                  run(
                                    { kind: "Payout", jobs: pending },
                                    pending,
                                  )
                                }
                                reject={() => {
                                  queue(null);
                                  fail("");
                                  note("Rejected. No funds moved.");
                                }}
                              />
                            ) : (
                              <>
                                <div className="line simulate">
                                  <b>Approval queue · Empty</b>
                                  <button disabled={running} onClick={preset}>
                                    Simulate blocked &amp; pending
                                  </button>
                                </div>
                                {jobs.map((job, i) => {
                                  const change = (
                                    patch: Partial<typeof job>,
                                  ) => {
                                    advance(0);
                                    fail("");
                                    note("");
                                    edit(
                                      jobs.map((j, k) =>
                                        k === i ? { ...j, ...patch } : j,
                                      ),
                                    );
                                  };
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
                                        type="text"
                                        inputMode="decimal"
                                        disabled={!job.active || running}
                                        value={job.amount}
                                        onChange={(e) =>
                                          change({
                                            amount: e.target.value,
                                          })
                                        }
                                      />
                                    </div>
                                  );
                                })}
                                <div className="line">
                                  Total / available{" "}
                                  <b>
                                    {(() => {
                                      try {
                                        return sumAmounts(
                                          selected.map((j) => j.amount || "0"),
                                        );
                                      } catch {
                                        return "—";
                                      }
                                    })()}{" "}
                                    / {view.balance} demo USDT
                                  </b>
                                </div>
                              </>
                            )}
                            <Diff
                              team={team}
                              history={history}
                              decision={decision}
                              jobs={draft}
                            />
                            {!pending && (
                              <>
                                <p className={"decision " + decision.state}>
                                  {decision.reason}
                                </p>
                                <button
                                  className="primary"
                                  disabled={running || policy.paused}
                                  onClick={() =>
                                    run({ kind: "Payout", jobs: selected })
                                  }
                                >
                                  {decision.state === "review"
                                    ? "Request approval"
                                    : "Pay privately"}{" "}
                                  <ArrowRight />
                                </button>
                              </>
                            )}
                            {showResult(mine.length - 1)}
                          </>
                        ) : (
                          <>
                            <p>
                              Payments compiled. Change held by Boss Agent ·{" "}
                              {view.balance} demo USDT.
                            </p>
                            {showResult(mine.length - 1)}
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <h2>
                          {view.items.some((p) =>
                            workers.includes(p.worker as Worker),
                          )
                            ? "Choose a worker to withdraw"
                            : "External payment compiled"}
                        </h2>
                        <p>
                          Only local workers can inspect earnings here. External
                          recipients keep their own keys.
                        </p>
                        <div className="actions">
                          {view.items
                            .filter(
                              (p, i, a) =>
                                workers.includes(p.worker as Worker) &&
                                a.findIndex((j) => j.worker === p.worker) === i,
                            )
                            .map((p) => (
                              <button
                                aria-label={"Withdraw as " + p.worker}
                                disabled={running}
                                key={p.worker}
                                onClick={() => {
                                  advance(0);
                                  switchRole(p.worker as Worker);
                                }}
                              >
                                <Avatar role={p.worker as Worker} />
                                {p.worker}
                                <ArrowRight />
                              </button>
                            ))}
                        </div>
                        {showResult(mine.length - 1)}
                      </>
                    )}
                    {paid && (
                      <>
                        {cmpAmount(view.balance, "0") > 0 && !more && (
                          <button
                            className="another"
                            disabled={running}
                            onClick={() => {
                              compose(true);
                              focus(1);
                              advance(0);
                              fail("");
                              edit(
                                defaults.map((j) => ({
                                  ...j,
                                  active: j.worker === "Research",
                                  amount: "10",
                                })),
                              );
                            }}
                          >
                            New payout batch
                          </button>
                        )}
                        {manual && (
                          <ManualPay rows={manual.rows} note={manual.note} />
                        )}
                        <ReceiptExport
                          items={view.items}
                          boss
                          signer={issuer}
                          load={saveReceipt}
                          audience={audience}
                          setAudience={setAudience}
                          history={disclosures[audience] ?? []}
                          record={(who, item) =>
                            setDisclosures((old) => ({
                              ...old,
                              [who]: [...(old[who] ?? []), item],
                            }))
                          }
                        />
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
                              onChange={() => {
                                const next = { ...grant, totals: !grant.totals };
                                share(next);
                                if (next.totals)
                                  setDisclosures((old) => ({
                                    ...old,
                                    auditor: [
                                      ...(old.auditor ?? []),
                                      {
                                        kind: "grant-totals",
                                        count: view.items.length,
                                        total: sumAmounts(
                                          view.items.map((p) => p.amount),
                                        ),
                                      },
                                    ],
                                  }));
                              }}
                            />{" "}
                            Total and count
                          </label>
                          <DisclosureWarning
                            audience="auditor"
                            history={(disclosures.auditor ?? []).slice(0, -1)}
                            proposed={
                              (disclosures.auditor ?? []).at(-1) ?? null
                            }
                            payments={view.items}
                          />
                          {view.items.map((p, i) => (
                            <label key={i}>
                              <input
                                type="checkbox"
                                disabled={running}
                                checked={grant.items.includes(i)}
                                onChange={() => {
                                  const checked = !grant.items.includes(i);
                                  share({
                                    ...grant,
                                    items: checked
                                      ? [...grant.items, i]
                                      : grant.items.filter((k) => k !== i),
                                  });
                                  if (checked)
                                    setDisclosures((old) => ({
                                      ...old,
                                      auditor: [
                                        ...(old.auditor ?? []),
                                        {
                                          kind: "grant-item",
                                          payment: i,
                                          amount: parseAmount(p.amount),
                                          worker: p.worker,
                                        },
                                      ],
                                    }));
                                }}
                              />
                              {p.worker} · {p.task} · {p.amount} demo USDT
                            </label>
                          ))}
                        </section>
                      </>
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
                        {view.items.map((item, i) => (
                          <section key={i}>
                            <div className="line">
                              {item.task}
                              <b>{item.amount} demo USDT</b>
                            </div>
                            <button
                              disabled={busy}
                              onClick={() => {
                                if (receipt && opened === i) {
                                  reveal("");
                                  return;
                                }
                                mark(i);
                                reveal("");
                                void decrypt(role as Worker, item.encrypted);
                              }}
                            >
                              <LockKeyhole />
                              {receipt && opened === i
                                ? "Hide receipt"
                                : "Decrypt receipt"}
                            </button>
                            {receipt && opened === i && (
                              <p className="positive">{receipt}</p>
                            )}
                          </section>
                        ))}
                        <ReceiptExport
                          items={view.items}
                          boss={false}
                          signer={issuer}
                          load={saveReceipt}
                          audience={audience}
                          setAudience={setAudience}
                          history={disclosures[audience] ?? []}
                          record={(who, item) =>
                            setDisclosures((old) => ({
                              ...old,
                              [who]: [...(old[who] ?? []), item],
                            }))
                          }
                        />
                        <h3>Unshield / Withdraw</h3>
                        <p>
                          The destination and amount become public. Any change
                          stays private.
                        </p>
                        <code>{wallet(role as Worker)}</code>
                        {cmpAmount(view.balance, "0") > 0 && (
                          <Edges
                            entries={entries}
                            amount={withdraw}
                            address={wallet(role as Worker)}
                          />
                        )}
                        {cmpAmount(view.balance, "0") > 0 && (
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
              {view.type === "observer" && <PublicActivity entries={entries} />}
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
                    view.items.map((p, i) => (
                      <div className="line" key={i}>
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
          <p>{info} · BSC 56 (local compilation) · No submission.</p>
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
              replace={replaceTeam}
              regenerate={(a) => replaceTeam({ ...team, [a]: identity() })}
            />
          ) : dialog === "verify" ? (
            <Verifier last={last} signer={issuer} />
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
