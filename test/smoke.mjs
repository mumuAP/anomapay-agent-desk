import "./wasm-loader.mjs";
import { initialize, identity } from "../src/arm.ts";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";
await initialize();
const address = identity().address;
mkdirSync(".local", { recursive: true });
const cwd = mkdtempSync(resolve(".local/agent-smoke-"));
const cmd = ["--import", import.meta.resolve("tsx"), resolve("agent/desk.ts")];
function cli(tool, args) {
  const output = execFileSync(
    process.execPath,
    [...cmd, tool, JSON.stringify(args)],
    { cwd, stdio: ["pipe", "pipe", "pipe"], encoding: "utf8" },
  );
  return JSON.parse(output);
}
assert.ok(cli("validate_address", { address }).valid);
const { request } = cli("create_request", {
  recipient: address,
  amount: "12",
  purpose: "Report",
});
const messages = [
  ["initialize"],
  ["tools/list"],
  ...[
    "preflight",
    "propose",
    "propose",
    "approve",
    "set_policy",
    "status",
    "verify_receipt",
  ].map((name) => [
    "tools/call",
    {
      name,
      arguments:
        name === "status"
          ? { id: request.id }
          : name === "verify_receipt"
            ? { receipt: "{}" }
            : { request },
    },
  ]),
];
const input =
  messages
    .map(([method, params], id) =>
      JSON.stringify({ jsonrpc: "2.0", method, id, params }),
    )
    .join("\n") + "\n";
const raw = execFileSync(process.execPath, [...cmd, "mcp"], {
  cwd,
  input,
  encoding: "utf8",
  stdio: ["pipe", "pipe", "pipe"],
});
assert.ok(
  !/"(privateKey|storageKey|nk|nullifierKey|keyring|password|seed)"/i.test(raw),
);
const results = raw
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line).result);
assert.equal(results.length, messages.length);
assert.ok(
  results.every(
    (r) => r._meta.txHash === null && r._meta.settlement === "local-simulation",
  ),
);
assert.equal(results[1].tools.length, 6);
assert.equal(results[2].structuredContent.eligible, true);
assert.equal(results[3].structuredContent.state, "pending");
assert.equal(results[4].structuredContent.state, "blocked");
assert.ok(results[5].isError && results[6].isError);
assert.equal(results[7].structuredContent.state, "pending");
assert.equal(results[8].structuredContent.valid, false);
assert.equal(
  spawnSync(process.execPath, [...cmd, "approve", request.id], {
    cwd,
    input: request.id + "\n",
  }).status,
  1,
);
assert.equal(cli("status", { id: request.id }).state, "pending");
console.log(
  "CLI + MCP smoke passed: six tools, proposals, replay, human-only approval and output hygiene.",
);
