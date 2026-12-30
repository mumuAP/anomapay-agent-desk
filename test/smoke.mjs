import "./wasm-loader.mjs";
import { noteReceipt } from "../src/note.ts";
import { initialize, identities, compile } from "../src/arm.ts";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";
await initialize();
const team = identities(),
  address = team.Research.address;
const shield = await compile(team, [], { kind: "Shield", amount: 20 });
const payout = await compile(team, [shield], {
  kind: "Payout",
  jobs: [{ worker: "Research", address, amount: 12, task: "Report" }],
});
const receipt = await noteReceipt(team, payout, 0);
function checkOutput(data) {
  assert.ok(
    !/"(privateKey|storageKey|nk|nullifierKey|keyring|password|seed)"/i.test(
      data,
    ),
  );
  for (const { keys: k } of Object.values(team))
    for (const bytes of [
      k.authorityKeyPair.privateKey,
      k.encryptionKeyPair.privateKey,
      k.discoveryKeyPair.privateKey,
      k.nullifierKeyPair.nk,
      k.storageKey,
    ]) {
      for (const format of ["hex", "base64"])
        assert.ok(!data.includes(Buffer.from(bytes).toString(format)));
    }
}
checkOutput(receipt);
mkdirSync(".local", { recursive: true });
const cwd = mkdtempSync(resolve(".local/agent-smoke-"));
const cmd = ["--import", import.meta.resolve("tsx"), resolve("agent/desk.ts")];
function cli(tool, args) {
  const output = execFileSync(
    process.execPath,
    [...cmd, tool, JSON.stringify(args)],
    { cwd, stdio: ["pipe", "pipe", "pipe"], encoding: "utf8" },
  );
  checkOutput(output);
  const parsed = JSON.parse(output);
  assert.ok(parsed.txHash === null && parsed.settlement === "local-simulation");
  return parsed;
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
  ["tools/call", { name: "verify_receipt", arguments: { receipt } }],
  ["tools/call", { name: "validate_address", arguments: { address } }],
  [
    "tools/call",
    {
      name: "create_request",
      arguments: { recipient: address, amount: "4", purpose: "Report" },
    },
  ],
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
checkOutput(raw);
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
assert.equal(results[9].structuredContent.valid, true);
assert.equal(results[10].structuredContent.valid, true);
assert.ok(results[11].structuredContent.request.id);
assert.equal(cli("decisions", {}).events.length, 1);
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
