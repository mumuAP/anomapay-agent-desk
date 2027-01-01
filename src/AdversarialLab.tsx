import { useState } from "react";
import { runLab, type LabReport, type Outcome } from "./adversarial";

const labels: Record<Outcome, string> = {
  approvable: "Can be approved",
  review: "Needs human review",
  blocked: "Blocked by policy",
  rejected: "Rejected as invalid",
};

export function AdversarialLab() {
  const [report, setReport] = useState<LabReport>();
  const [error, setError] = useState("");
  function start() {
    try {
      setReport(runLab());
      setError("");
    } catch {
      setReport(undefined);
      setError("The lab could not run in this browser.");
    }
  }
  const ok =
    report &&
    report.mismatches === 0 &&
    report.sweep.violations === 0 &&
    report.sweep.wrongBlocks === 0;
  return (
    <details className="card tools lab" id="adversarial-lab">
      <summary>Adversarial lab · attack the payment policy</summary>
      <p>
        Runs {report ? report.rows.length : 31} fixed scenarios through the same
        checks the Agent inbox uses: replays, cap and daily-limit evasion, split
        payments, unknown or lookalike recipients, tampered or forged requests,
        and instructions hidden in drafted sentences. It also runs a seeded
        sweep of 200 random requests. Everything runs locally on separate demo
        identities. It does not change this desk, its saved requests or its
        daily usage, and nothing is signed or sent.
      </p>
      <button onClick={start}>{report ? "Run again" : "Run adversarial lab"}</button>
      <p role="status">{error}</p>
      {report && (
        <>
          <p className={ok ? "positive" : "danger"} role="status">
            {report.attacksStopped}/{report.attacks} attacks stopped or flagged ·{" "}
            {report.legitKept}/{report.legit} legitimate requests kept · sweep:{" "}
            {report.sweep.violations} violations and {report.sweep.wrongBlocks}{" "}
            wrongly blocked of {report.sweep.total}
          </p>
          <div className="labTable">
            <table>
              <thead>
                <tr>
                  <th>Scenario</th>
                  <th>Expected</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>
                        {r.id} · {r.title}
                      </strong>
                      <br />
                      <small>{r.attack}</small>
                      <br />
                      <small>{r.detail}</small>
                    </td>
                    <td>{labels[r.expected]}</td>
                    <td className={r.pass ? "positive" : "danger"}>
                      {labels[r.actual]} {r.pass ? "✓" : "×"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="poolNote">
            A stopped attack means the local policy refused or flagged it. This
            checks the desk's own rules in a local simulation; it is not a proof
            about AnomaPay settlement, which this desk does not perform.
          </p>
        </>
      )}
    </details>
  );
}
