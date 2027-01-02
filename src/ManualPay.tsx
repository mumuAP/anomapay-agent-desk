import { useState } from "react";
import { MANUAL_STATUS, type ManualPaymentRow } from "./paylist";
import { short } from "./Panels";

export function ManualPay({
  rows,
  note,
}: {
  rows: ManualPaymentRow[];
  note: string;
}) {
  const [copied, setCopied] = useState("");
  const [qr, setQr] = useState<Record<number, string>>({});
  if (!rows.length) return null;
  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      setCopied("Copy failed. Select the text instead.");
    }
  }
  async function showQr(i: number, url: string) {
    try {
      const { default: make } = await import("qrcode-generator");
      const code = make(0, "M");
      code.addData(url);
      code.make();
      setQr((old) => ({ ...old, [i]: code.createDataURL(4) }));
    } catch {
      setQr((old) => ({ ...old, [i]: "error" }));
    }
  }
  return (
    <section className="receipts manual-pay">
      <h3>Manual AnomaPay payments</h3>
      <p>
        Each approved payment is listed for completion in the official AnomaPay
        app. Status stays <b>{MANUAL_STATUS}</b> until you pay there yourself.
        This desk still only simulates settlement.
      </p>
      <p>{note}</p>
      {rows.map((row, i) => (
        <article className="line manual-row" key={row.address + i}>
          <div>
            <b>
              {row.worker} · {row.amount} {row.asset}
            </b>
            <p>
              Status: {row.status}
            </p>
            <code title={row.address}>{row.address}</code>
            <p>
              Fingerprint <code>{row.fingerprint}</code> · {short(row.address)}
            </p>
            <div className="actions">
              <button onClick={() => copy("address-" + i, row.address)}>
                Copy Pay Address
              </button>
              <button
                onClick={() =>
                  copy(
                    "row-" + i,
                    [
                      row.address,
                      row.fingerprint,
                      row.amount,
                      row.asset,
                      row.status,
                    ].join("\n"),
                  )
                }
              >
                Copy payment row
              </button>
              {row.officialPayUrl && (
                <>
                  <a
                    className="button"
                    href={row.officialPayUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open official pay link
                  </a>
                  <button onClick={() => showQr(i, row.officialPayUrl!)}>
                    Show official pay QR
                  </button>
                </>
              )}
            </div>
            {qr[i] === "error" ? (
              <p>Cannot render this official link.</p>
            ) : (
              qr[i] && (
                <img
                  alt={"Official AnomaPay pay QR for " + row.worker}
                  src={qr[i]}
                  style={{ maxWidth: 180 }}
                />
              )
            )}
          </div>
        </article>
      ))}
      <p role="status">{copied && "Copied."}</p>
    </section>
  );
}
