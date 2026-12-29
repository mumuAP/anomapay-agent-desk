import { useState } from "react";
import {
  config,
  snapshot,
  refreshConfig,
  display,
  units,
  token,
} from "./config";
export async function readContracts(request = fetch) {
  async function rpc(id: number, method: string, params: string[]) {
    const res = await request("https://bsc-dataseed.bnbchain.org/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      body: JSON.stringify({ jsonrpc: "2.0", method, params, id }),
    });
    if (!res.ok) throw Error("RPC unavailable");
    const reply = await res.json();
    if (
      reply.error ||
      reply.id !== id ||
      reply.jsonrpc !== "2.0" ||
      typeof reply.result !== "string"
    )
      throw Error("Invalid response");
    return reply.result as string;
  }
  if ((await rpc(1, "eth_chainId", [])) !== "0x38")
    throw Error("Unexpected chain");
  const code = async (id: number, address: string) => {
    const hex = await rpc(id, "eth_getCode", [address, "latest"]);
    if (!/^0x([a-f0-9]{2})*$/i.test(hex)) throw Error("Invalid code");
    return hex === "0x" ? "no code" : "code present";
  };
  const [adapter, forwarder] = await Promise.all([
    code(2, config.protocolAdapterAddress),
    code(3, config.forwarderAddress),
  ]);
  return (
    "BSC mainnet · Protocol adapter " + adapter + " · Forwarder " + forwarder
  );
}
export function Network() {
  const [status, report] = useState("");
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
          <p>
            Optional public RPC · checks code presence only. The provider sees
            your IP.
          </p>
          <button
            disabled={status === "Reading BSC…"}
            onClick={async () => {
              report("Reading BSC…");
              try {
                report(await readContracts());
              } catch {
                report("RPC unavailable. Local simulation remains available.");
              }
            }}
          >
            Check BSC contracts
          </button>
          <p role="status">{status}</p>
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
