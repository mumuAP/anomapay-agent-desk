import { useState } from "react";
import { parseIntent, type Intent } from "./intents";
export function fromLink(fragment: string) {
  if (!fragment.startsWith("#request=") || fragment.length > 4096) return "";
  try {
    return JSON.stringify(
      parseIntent(JSON.parse(decodeURIComponent(fragment.slice(9)))),
      null,
      2,
    );
  } catch {
    return "";
  }
}
export function RequestQR({ request }: { request: Intent }) {
  const [image, set] = useState("");
  const link =
    location.origin +
    location.pathname +
    "#request=" +
    encodeURIComponent(JSON.stringify(request));
  return (
    <div>
      <button
        onClick={async () => {
          if (image) {
            set("");
            return;
          }
          try {
            const { default: qr } = await import("qrcode-generator");
            const code = qr(0, "M");
            code.addData(link);
            code.make();
            set(code.createDataURL(4));
          } catch {
            set("error");
          }
        }}
      >
        {image ? "Hide QR" : "Show request QR"}
      </button>
      {image === "error" ? (
        <p>Cannot render this request.</p>
      ) : (
        image && (
          <>
            <p>
              Anyone with the link can read the request. Scanning only opens a
              draft. Use a reachable host.
            </p>
            <img
              style={{ maxWidth: "100%", display: "block" }}
              src={image}
              alt="Payment request QR"
            />
            <input
              aria-label="Request link"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
            />
          </>
        )
      )}
    </div>
  );
}
