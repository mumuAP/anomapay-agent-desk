import { useState, useEffect, useRef } from "react";
import { FileCheck2, LockKeyhole } from "lucide-react";
import { backup, restore } from "./backup";
import type { Team } from "./arm";
import type { Job } from "./ledger";
import {
  type Issuer,
  totalReceipt,
  minimumReceipt,
  verifyReceipt,
  tamper,
} from "./receipts";
import { LiveAnomaPayAdapter } from "./settlement";

import { noteReceipt } from "./note";
import type { Result } from "./arm";
export function NoteExports({
  team,
  mine,
  load,
}: {
  team: Team;
  mine: Result[];
  load: (s: string) => void;
}) {
  const [consent, agree] = useState(false),
    [msg, report] = useState("");
  const payouts = mine.filter((r) => r.entry.kind === "Payout");
  if (!payouts.length) return null;
  return (
    <details className="tools receipts">
      <summary>ARM note receipts · v2</summary>
      <p>
        Opening a single note reveals its amount, recipient, issuer and note
        randomness. The signed Merkle root comes from this simulation. No
        on-chain settlement is proven.
      </p>
      <label>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => agree(e.target.checked)}
        />{" "}
        Share amount and recipient
      </label>
      {payouts.map(
        (r, i) =>
          r.entry.kind === "Payout" &&
          r.entry.payments.map((p, j) => (
            <div key={i + "-" + j}>
              <button
                disabled={!consent}
                onClick={async () => {
                  try {
                    const text = await noteReceipt(team, r, j);
                    load(text);
                    save(text, "arm-note-v2");
                    report("Ready in Verify Receipt.");
                  } catch {
                    report("Unable to open this note.");
                  }
                }}
              >
                Export note · {p.worker} · {p.amount} · batch {i + 1}
              </button>
            </div>
          )),
      )}
      <p role="status">{msg}</p>
    </details>
  );
}
export function save(text: string, name: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function BackupPanel({
  team,
  locked,
  replace,
}: {
  team: Team;
  locked: boolean;
  replace: (team: Team) => void;
}) {
  const [pass, password] = useState(""),
    [file, choose] = useState<File>();
  const [message, report] = useState(""),
    [busy, lock] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function transfer(importing: boolean) {
    report("");
    lock(true);
    try {
      if (importing) {
        if (locked || !file || file.size > 4096) throw Error();
        const next = await restore(await file.text(), pass);
        if (!alive.current) return;
        replace(next);
        report("Four identities restored. Review the worker allowlist.");
      } else {
        const data = await backup(team, pass);
        if (!alive.current) return;
        save(data, "agent-desk-encrypted");
        report(
          "Encrypted backup created. Keep the file and passphrase separate.",
        );
      }
    } catch {
      report(
        importing
          ? "Wrong passphrase or damaged backup. Identities unchanged."
          : "Backup failed. No file exported.",
      );
    } finally {
      password("");
      lock(false);
    }
  }
  const disabled = busy || pass.length < 12 || !pass.trim();
  return (
    <details className="vault">
      <summary>Keyring encrypted backup &amp; restore</summary>
      <p>
        All four demo identities only. No balances, policy or receipts. Use a
        unique passphrase of at least 12 characters. Lost passphrases cannot be
        recovered.
      </p>
      <label>
        Backup passphrase
        <input
          type="password"
          value={pass}
          disabled={busy}
          maxLength={256}
          autoComplete="new-password"
          onChange={(e) => password(e.target.value)}
        />
      </label>
      <button disabled={disabled} onClick={() => transfer(false)}>
        <LockKeyhole /> Export encrypted backup
      </button>
      {locked ? (
        <p>Reset the round before restoring.</p>
      ) : (
        <>
          <label>
            Encrypted backup file
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy}
              onChange={(e) => {
                choose(e.target.files?.[0]);
                report("");
              }}
            />
          </label>
          <button disabled={disabled || !file} onClick={() => transfer(true)}>
            Restore and replace identities
          </button>
        </>
      )}
      <p role="status">{busy ? "Processing locally…" : message}</p>
    </details>
  );
}
export function ReceiptExport({
  items,
  boss,
  signer,
  load,
}: {
  items: Job[];
  boss: boolean;
  signer: Promise<Issuer>;
  load: (s: string) => void;
}) {
  const [message, report] = useState("");
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function create(item?: Job) {
    try {
      const issuer = await signer;
      const text = item
        ? await minimumReceipt(issuer, item)
        : await totalReceipt(issuer, items);
      if (!active.current) return;
      load(text);
      save(text, item ? "minimum-receipt" : "total-receipt");
      report("Exported. Open Verify Receipt to check the signature.");
    } catch {
      report("Signing unavailable. Use a browser with Ed25519 support.");
    }
  }
  return (
    <section className="receipts">
      <h3>
        <FileCheck2 /> Selective receipts
      </h3>
      <p>
        Sign one statement about the simulated ledger. The file omits
        identities, tasks and individual amounts.
      </p>
      {boss && (
        <button onClick={() => create()}>
          Export total &amp; count · {items.reduce((n, i) => n + i.amount, 0)} /{" "}
          {items.length}
        </button>
      )}
      {items.map((item, i) =>
        item.amount >= 20 ? (
          <button key={i} onClick={() => create(item)}>
            Export ≥ 20 · {item.worker} · #{i + 1}
          </button>
        ) : null,
      )}
      {!boss && !items.some((i) => i.amount >= 20) && (
        <p>No payment meets the 20 demo USDT minimum.</p>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
export function Verifier({
  last,
  signer,
}: {
  last: string;
  signer: Promise<Issuer>;
}) {
  const [value, set] = useState("");
  const [result, show] = useState<
    Awaited<ReturnType<typeof verifyReceipt>> | undefined
  >();
  const [local, identify] = useState("");
  useEffect(() => {
    void signer.then(
      (k) => identify(k.publicKey),
      () => identify(""),
    );
  }, [signer]);
  useEffect(() => {
    let active = true;
    if (value)
      void verifyReceipt(value).then((r) => {
        if (active) show(r);
      });
    return () => {
      active = false;
    };
  }, [value]);
  function edit(s: string) {
    if (s !== value) {
      show(undefined);
      set(s);
    }
  }
  return (
    <div className="verify">
      <p>
        Paste the original signed JSON, including formatting. No network request
        is made.
      </p>
      <textarea
        aria-label="Signed receipt JSON"
        spellCheck={false}
        value={value}
        onChange={(e) => edit(e.target.value)}
        placeholder="Paste a signed receipt here"
      />
      <div className="actions">
        <button disabled={!last} onClick={() => edit(last)}>
          Load last export
        </button>
        <button disabled={!value} onClick={() => edit(tamper(value))}>
          Tamper 1 character
        </button>
      </div>
      <div aria-live="polite">
        {value &&
          (result === undefined ? (
            <p>Checking…</p>
          ) : !result ? (
            <p className="danger">
              Receipt mismatch. Invalid signature or modified JSON.
            </p>
          ) : (
            <>
              <h3 className="positive">Valid signature</h3>
              <p>
                {result.claim.kind === "note" ? (
                  <>
                    ARM note verified · {result.claim.amount} demo USDT ·
                    Recipient <code>{result.claim.recipient}</code> Commitment
                    and batch proof match. No proof of settlement.
                  </>
                ) : result.claim.kind === "total" ? (
                  result.claim.count +
                  " payments · " +
                  result.claim.total +
                  " demo USDT"
                ) : (
                  "One payment ≥ 20 demo USDT"
                )}
              </p>
              <p>
                {local === result.issuer
                  ? "Signed by this desk."
                  : "External signer. Check the public key independently."}
              </p>
              <code>{result.issuer}</code>
            </>
          ))}
      </div>
      <p>
        This verifies a local issuer’s statement. It cannot establish a real
        payment, a range proof or the signer’s identity.
      </p>
    </div>
  );
}
export function LiveCheck() {
  const [message, show] = useState("");
  return (
    <>
      <button
        onClick={() => {
          try {
            new LiveAnomaPayAdapter().check();
          } catch (e) {
            show((e as Error).message);
          }
        }}
      >
        Check live readiness
      </button>
      <p role="status">{message}</p>
    </>
  );
}
