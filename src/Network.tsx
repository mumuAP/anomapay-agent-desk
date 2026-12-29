import { useState } from "react";
import {
  config,
  snapshot,
  refreshConfig,
  display,
  units,
  token,
} from "./config";
export function Network() {
  const [message, set] = useState("");
  return (
    <section className="card network">
      <div>
        <b>
          Compiled locally with AnomaPay's public BSC configuration. Not proven,
          not broadcast, no funds.
        </b>
        <details>
          <summary>
            Snapshot · {snapshot.retrieved} · {token.symbol} · {token.decimals}{" "}
            decimals
          </summary>
          <p>
            Demo wallet addresses and Permit2 signature are synthetic.{" "}
            {display(units(1))} demo USDT = {units(1).toString()} base units.
          </p>
          <code>Protocol adapter {config.protocolAdapterAddress}</code>
          <code>Forwarder {config.forwarderAddress}</code>
          <code>Token {token.address}</code>
          <code>Logic {config.transferLogicVerifyingKey}</code>
          <a href={snapshot.source} rel="noreferrer">
            Public configuration
          </a>
        </details>
        {message && <p role="status">{message}</p>}
      </div>
      <button
        onClick={async () => {
          set("Checking…");
          try {
            set(await refreshConfig());
          } catch {
            set("Refresh unavailable. Using snapshot " + snapshot.retrieved);
          }
        }}
      >
        Refresh configuration
      </button>
    </section>
  );
}
