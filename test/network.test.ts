import "./wasm-loader.mjs";
import { it, expect } from "vitest";
import { readContracts } from "../src/Network";
import { config } from "../src/config";
it("restricts explicit RPC to chain ID and the two pinned contracts", async () => {
  const calls: unknown[] = [];
  const result = await readContracts(async (_, init) => {
    const { method, params, id } = JSON.parse(String(init?.body));
    calls.push([method, ...params]);
    return Response.json({
      id,
      jsonrpc: "2.0",
      result: ["", "0x38", "0x12", "0x"][id],
    });
  });
  expect(calls).toEqual([
    ["eth_chainId"],
    ["eth_getCode", config.protocolAdapterAddress, "latest"],
    ["eth_getCode", config.forwarderAddress, "latest"],
  ]);
  expect(result).toContain("code present · Forwarder no code");
});
it("stops before reading code on a different network", async () => {
  await expect(
    readContracts(async () =>
      Response.json({ id: 1, jsonrpc: "2.0", result: "0x1" }),
    ),
  ).rejects.toThrow(/chain/);
});
