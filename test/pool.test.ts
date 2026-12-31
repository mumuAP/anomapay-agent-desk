import "./wasm-loader.mjs";
import { it, expect } from "vitest";
import {
  readPoolState,
  formatUnits,
  SELECTORS,
} from "../src/PoolEvidence";
import { config, token } from "../src/config";

const w = (n: bigint | number) => "0x" + BigInt(n).toString(16).padStart(64, "0");
const root = "0x" + "ab".repeat(32);

function fake(
  overrides: Record<string, unknown> = {},
  log: unknown[] = [],
): typeof fetch {
  return (async (url: string, init?: RequestInit) => {
    const { method, params } = JSON.parse(String(init?.body));
    log.push([String(url), method, params]);
    let result: unknown;
    if (method === "eth_chainId") result = "0x38";
    else if (method === "eth_blockNumber") result = "0x87f0000";
    else if (method === "eth_getBlockByNumber")
      result = { timestamp: "0x69550000" };
    else if (method === "eth_call") {
      const data = String(params[0].data);
      if (data === SELECTORS.commitmentCount) result = w(12019);
      else if (data === SELECTORS.commitmentTreeDepth) result = w(14);
      else if (data === SELECTORS.commitmentTreeCapacity) result = w(16384);
      else if (data === SELECTORS.latestCommitmentTreeRoot) result = root;
      else if (data === SELECTORS.paused) result = w(0);
      else if (data.startsWith(SELECTORS.balanceOf))
        result = w(1832131982256735700000n);
      else throw Error("unexpected selector " + data);
    }
    if (method in overrides) result = overrides[method];
    if (
      typeof overrides.call === "function" &&
      method === "eth_call"
    )
      result = (overrides.call as (d: string) => unknown)(params[0].data) ?? result;
    return Response.json({ id: 1, jsonrpc: "2.0", result });
  }) as typeof fetch;
}

it("reads the live pool state with pinned contracts at one block", async () => {
  const log: unknown[] = [];
  const s = await readPoolState(fake({}, log), ["https://rpc.example/"]);
  expect(s.count).toBe(12019n);
  expect(s.depth).toBe(14n);
  expect(s.capacity).toBe(16384n);
  expect(s.root).toBe(root);
  expect(s.paused).toBe(false);
  expect(s.block).toBe(0x87f0000n);
  expect(formatUnits(s.poolBalance, token.decimals)).toBe("1,832.13");
  const calls = log.filter((c) => (c as unknown[])[1] === "eth_call");
  for (const c of calls) {
    const [, , params] = c as [string, string, [{ to: string }, string]];
    expect(params[1]).toBe("0x87f0000");
    expect([config.protocolAdapterAddress, token.address]).toContain(
      params[0].to,
    );
  }
  const balance = calls
    .map((c) => (c as [string, string, [{ data: string }]])[2][0].data)
    .find((d) => d.startsWith(SELECTORS.balanceOf))!;
  expect(balance.slice(-40)).toBe(
    config.forwarderAddress.slice(2).toLowerCase(),
  );
  expect(log.every((c) => (c as string[])[0] === "https://rpc.example/")).toBe(
    true,
  );
  expect(
    log.some((c) => /eth_send|sign/i.test((c as string[])[1])),
  ).toBe(false);
});

it("falls back to the second public RPC", async () => {
  const log: unknown[] = [];
  const good = fake({}, log);
  const request = (async (url: string, init?: RequestInit) => {
    if (String(url) === "https://bad.example/") throw Error("offline");
    return good(url as never, init);
  }) as typeof fetch;
  const s = await readPoolState(request, [
    "https://bad.example/",
    "https://rpc.example/",
  ]);
  expect(s.endpoint).toBe("https://rpc.example/");
});

it("rejects another chain, malformed data and impossible tree sizes", async () => {
  await expect(
    readPoolState(fake({ eth_chainId: "0x61" }), ["https://rpc.example/"]),
  ).rejects.toThrow(/chain/);
  await expect(
    readPoolState(
      fake({ call: (d: string) => (d === SELECTORS.commitmentCount ? "0x12" : undefined) }),
      ["https://rpc.example/"],
    ),
  ).rejects.toThrow(/return data/);
  await expect(
    readPoolState(
      fake({
        call: (d: string) =>
          d === SELECTORS.commitmentCount ? w(20000) : undefined,
      }),
      ["https://rpc.example/"],
    ),
  ).rejects.toThrow(/tree size/);
  await expect(
    readPoolState(fake({ eth_blockNumber: "latest" }), ["https://rpc.example/"]),
  ).rejects.toThrow(/Invalid response/);
});

it("still reports state when the block header is unavailable", async () => {
  const s = await readPoolState(fake({ eth_getBlockByNumber: null }), [
    "https://rpc.example/",
  ]);
  expect(s.blockTime).toBeNull();
  expect(s.count).toBe(12019n);
});
