import { useState } from "react";
import { config, token } from "./config";

// Read-only view of the public AnomaPay ProtocolAdapter state on BSC mainnet.
// Selectors are the first four bytes of keccak256 of the pa-evm interface
// signatures (anoma/pa-evm contracts/src/interfaces/ICommitmentTree.sol).
export const RPCS = [
  "https://bsc-dataseed.bnbchain.org/",
  "https://bsc-rpc.publicnode.com",
];
export const SELECTORS = {
  commitmentCount: "0xc44956d1",
  commitmentTreeDepth: "0xa06056f7",
  commitmentTreeCapacity: "0xfe18ab91",
  latestCommitmentTreeRoot: "0xbdeb442d",
  paused: "0x5c975abb",
  balanceOf: "0x70a08231",
} as const;

export interface PoolState {
  endpoint: string;
  block: bigint;
  blockTime: Date | null;
  count: bigint;
  depth: bigint;
  capacity: bigint;
  root: string;
  paused: boolean;
  poolBalance: bigint;
}

type Request = typeof fetch;

async function rpc(
  request: Request,
  endpoint: string,
  method: string,
  params: unknown[],
): Promise<unknown> {
  const res = await request(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    body: JSON.stringify({ jsonrpc: "2.0", method, params, id: 1 }),
  });
  if (!res.ok) throw Error("RPC unavailable");
  const reply = await res.json();
  if (reply.error || reply.id !== 1 || reply.jsonrpc !== "2.0")
    throw Error("Invalid response");
  return reply.result;
}

async function hex(
  request: Request,
  endpoint: string,
  method: string,
  params: unknown[],
) {
  const result = await rpc(request, endpoint, method, params);
  if (typeof result !== "string" || !/^0x[0-9a-f]*$/i.test(result))
    throw Error("Invalid response");
  return result;
}

function word(value: string) {
  if (!/^0x[0-9a-f]{64}$/i.test(value)) throw Error("Unexpected return data");
  return BigInt(value);
}

async function readFrom(request: Request, endpoint: string): Promise<PoolState> {
  if ((await hex(request, endpoint, "eth_chainId", [])) !== "0x38")
    throw Error("Unexpected chain");
  const block = BigInt(await hex(request, endpoint, "eth_blockNumber", []));
  const tag = "0x" + block.toString(16);
  const call = (to: string, data: string) =>
    hex(request, endpoint, "eth_call", [{ to, data }, tag]);
  const adapter = config.protocolAdapterAddress;
  const [count, depth, capacity, root, paused, balance] = await Promise.all([
    call(adapter, SELECTORS.commitmentCount),
    call(adapter, SELECTORS.commitmentTreeDepth),
    call(adapter, SELECTORS.commitmentTreeCapacity),
    call(adapter, SELECTORS.latestCommitmentTreeRoot),
    call(adapter, SELECTORS.paused),
    call(
      token.address,
      SELECTORS.balanceOf +
        config.forwarderAddress.slice(2).toLowerCase().padStart(64, "0"),
    ),
  ]);
  if (!/^0x[0-9a-f]{64}$/i.test(root)) throw Error("Unexpected root");
  const pausedWord = word(paused);
  if (pausedWord > 1n) throw Error("Unexpected paused value");
  let blockTime: Date | null = null;
  try {
    const h = await rpc(request, endpoint, "eth_getBlockByNumber", [tag, false]);
    const ts =
      h && typeof h === "object"
        ? (h as { timestamp?: unknown }).timestamp
        : undefined;
    if (typeof ts === "string" && /^0x[0-9a-f]+$/i.test(ts))
      blockTime = new Date(Number(BigInt(ts)) * 1000);
  } catch {
    blockTime = null;
  }
  const state: PoolState = {
    endpoint,
    block,
    blockTime,
    count: word(count),
    depth: word(depth),
    capacity: word(capacity),
    root: root.toLowerCase(),
    paused: pausedWord === 1n,
    poolBalance: word(balance),
  };
  if (
    state.capacity === 0n ||
    state.count > state.capacity ||
    state.depth === 0n ||
    state.depth > 32n
  )
    throw Error("Unexpected tree size");
  return state;
}

export async function readPoolState(
  request: Request = fetch,
  endpoints: string[] = RPCS,
): Promise<PoolState> {
  let last: unknown;
  for (const endpoint of endpoints) {
    try {
      return await readFrom(request, endpoint);
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : Error("RPC unavailable");
}

export function formatUnits(value: bigint, decimals: number, places = 2) {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const frac = (value % base)
    .toString()
    .padStart(decimals, "0")
    .slice(0, places);
  return whole.toLocaleString("en-US") + (places ? "." + frac : "");
}

const host = (endpoint: string) => {
  try {
    return new URL(endpoint).host;
  } catch {
    return endpoint;
  }
};

export function PoolEvidence() {
  const [state, setState] = useState<PoolState | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    setStatus("Reading BSC mainnet…");
    try {
      setState(await readPoolState());
      setStatus("");
    } catch {
      setStatus(
        "Public RPC unavailable. Nothing on this page depends on this check.",
      );
    } finally {
      setBusy(false);
    }
  }
  const pct =
    state && state.capacity
      ? (Number((state.count * 10000n) / state.capacity) / 100).toFixed(2)
      : "";
  return (
    <details className="card tools pool" id="live-pool">
      <summary>Live BSC mainnet · AnomaPay shielded pool</summary>
      <p>
        Read-only check of the public AnomaPay contracts on BNB Smart Chain
        mainnet (chain 56). Nothing is signed, sent or spent. The RPC provider
        sees your IP address. This page only reads when you press the button.
      </p>
      <button disabled={busy} onClick={load}>
        {state ? "Read again" : "Read live pool state"}
      </button>
      <p role="status">{status}</p>
      {state && (
        <div className="poolGrid">
          <dl>
            <div>
              <dt>Commitments in the shielded tree</dt>
              <dd>
                {state.count.toLocaleString("en-US")} of{" "}
                {state.capacity.toLocaleString("en-US")} ({pct}%)
              </dd>
            </div>
            <div>
              <dt>Tree depth</dt>
              <dd>{state.depth.toString()}</dd>
            </div>
            <div>
              <dt>Latest commitment tree root</dt>
              <dd>
                <code>{state.root}</code>
              </dd>
            </div>
            <div>
              <dt>USDT held by the ERC-20 forwarder</dt>
              <dd>{formatUnits(state.poolBalance, token.decimals)} USDT</dd>
            </div>
            <div>
              <dt>Protocol adapter paused</dt>
              <dd>{state.paused ? "yes" : "no"}</dd>
            </div>
            <div>
              <dt>Block</dt>
              <dd>
                {state.block.toLocaleString("en-US")}
                {state.blockTime &&
                  " · " +
                    state.blockTime
                      .toISOString()
                      .slice(0, 16)
                      .replace("T", " ") +
                    " UTC"}
              </dd>
            </div>
          </dl>
          <p className="poolNote">
            Read from {host(state.endpoint)}. Every shielded deposit, payment or
            withdrawal adds commitments to this tree. The commitments are
            opaque: they do not show who paid whom or how much. Deposits into
            and withdrawals from the pool are public token movements.
          </p>
        </div>
      )}
      <p className="poolNote">
        These are public records of the live protocol that this desk compiles
        for. Agent Desk did not create them, and the desk's own payouts are a
        local simulation.{" "}
        <a
          href={"https://bscscan.com/address/" + config.protocolAdapterAddress}
          target="_blank"
          rel="noreferrer"
        >
          Protocol adapter on BscScan
        </a>{" "}
        ·{" "}
        <a href="https://explorer.anoma.net/" target="_blank" rel="noreferrer">
          Anoma Explorer
        </a>
      </p>
    </details>
  );
}
