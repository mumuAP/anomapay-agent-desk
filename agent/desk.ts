import "../test/wasm-loader.mjs";
import { createInterface } from "node:readline/promises";
import {
  mkdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
  openSync,
  closeSync,
  unlinkSync,
  renameSync,
} from "node:fs";
import { resolve } from "node:path";
import { isValidPayAddress } from "@anomaorg/anoma-app-sdk";
import { initialize, compile, identities } from "../src/arm";
import { envelope } from "../src/note";
import { verifyReceipt } from "../src/receipts";
import { parseAmount, sumAmounts } from "../src/amount";
import { usagePace } from "../src/guardrails";
import { manualPaymentList } from "../src/paylist";
import {
  review,
  createIntent,
  parseIntent,
  logEvent,
  type Event,
  type Intent,
} from "../src/intents";
await initialize();
const dir = resolve(".local"),
  file = resolve(dir, "agent-queue.json");
mkdirSync(dir, { recursive: true });
type State = { requests: Record<string, Intent>; events: Event[] };
const read = (): State =>
  existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : { requests: {}, events: [] };
const limits = { daily: 100, cap: 50, paused: false, threshold: 30 };
function cliUsage(events: Event[], recipient?: string) {
  const day = new Date().toISOString().slice(0, 10);
  const approved = events.filter(
    (e) =>
      e.state === "approved" &&
      new Date(e.time).toISOString().slice(0, 10) === day,
  );
  const spent = sumAmounts(approved.map((e) => e.amount));
  const recipientSpent = recipient
    ? sumAmounts(
        approved.filter((e) => e.recipient === recipient).map((e) => e.amount),
      )
    : "0";
  return {
    daily: usagePace(spent === "0" && !approved.length ? "0" : spent, String(limits.daily)),
    recipient: recipient
      ? usagePace(recipientSpent, String(limits.daily))
      : null,
    note: "Local CLI/MCP usage for this queue only. Browser limits are a separate store. Settlement remains local-simulation.",
  };
}
async function change<T>(fn: (db: State) => Promise<T>) {
  const fd = openSync(file + ".lock", "wx");
  try {
    const db = read(),
      value = await fn(db);
    writeFileSync(file + ".next", JSON.stringify(db), { mode: 0o600 });
    renameSync(file + ".next", file);
    return value;
  } finally {
    closeSync(fd);
    unlinkSync(file + ".lock");
  }
}
const schema = (...fields: string[]) => ({
  type: "object",
  properties: Object.fromEntries(
    fields.map((f) => [f, { type: f === "request" ? "object" : "string" }]),
  ),
  required: fields,
  additionalProperties: false,
});
const tools = [
  ["validate_address", "Check a public Pay Address", schema("address")],
  [
    "create_request",
    "Create an unsigned 15-minute USDT request, amount as a decimal string",
    schema("recipient", "amount", "purpose"),
  ],
  ["preflight", "Check a request against local limits", schema("request")],
  ["propose", "Queue a request for human review", schema("request")],
  ["status", "Look up one proposal ID", schema("id")],
  ["verify_receipt", "Verify a single JSON receipt string", schema("receipt")],
] as const;
async function call(name: string, args: Record<string, unknown>) {
  const tool = tools.find((t) => t[0] === name);
  if (
    !tool ||
    Object.keys(args).length !== tool[2].required.length ||
    tool[2].required.some((f) => !(f in args))
  )
    throw Error();
  switch (name) {
    case "validate_address":
      return {
        valid:
          typeof args.address === "string" && isValidPayAddress(args.address),
      };
    case "create_request":
      return {
        request: createIntent(
          String(args.recipient),
          String(args.amount),
          String(args.purpose),
        ),
      };
    case "verify_receipt":
      return { valid: !!(await verifyReceipt(String(args.receipt))) };
    case "status":
      return {
        state: read().events.find((e) => e.id === args.id)?.state ?? "unknown",
      };
    case "preflight": {
      const request = parseIntent(args.request);
      const events = read().events;
      const result = review(request, events, limits);
      return { ...result, usage: cliUsage(events, request.recipient) };
    }
    case "propose":
      return change(async (db) => {
        const r = parseIntent(args.request),
          result = review(r, db.events, limits);
        if (!result.eligible) return { ...result, state: "blocked" };
        db.requests[r.id] = r;
        db.events.push(
          logEvent(
            r,
            "pending",
            result.split ? "split review" : "human review",
          ),
        );
        return { ...result, state: "pending", id: r.id };
      });
    default:
      throw Error();
  }
}
async function human(id: string, accept: boolean) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw Error();
  const r = parseIntent(read().requests[id]);
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await terminal.question(
    JSON.stringify({
      ...envelope,
      request: r,
      decision: accept ? "approve" : "reject",
      confirm: "Type the full ID to confirm",
    }) + "\n",
  );
  terminal.close();
  if (answer !== r.id) throw Error();
  return change(async (db) => {
    const index = db.events.findIndex(
      (e) => e.id === id && e.state === "pending",
    );
    if (index < 0 || JSON.stringify(db.requests[id]) !== JSON.stringify(r))
      throw Error();
    if (!accept) {
      db.events[index] = logEvent(r, "rejected", "human");
      return { state: "rejected" };
    }
    const result = review(r, db.events, limits, Date.now(), true);
    if (!result.eligible) return { ...result, state: "blocked" };
    const team = identities(),
      amount = parseAmount(r.amount);
    const mint = await compile(team, [], { kind: "Shield", amount });
    const paid = await compile(team, [mint], {
      kind: "Payout",
      jobs: [
        { worker: "Payee", address: r.recipient, amount, task: r.purpose },
      ],
    });
    db.events[index] = logEvent(r, "approved", "human");
    return {
      state: "approved",
      commitments: paid.entry.commitments,
      manualPayments: await manualPaymentList([
        {
          worker: "Payee",
          address: r.recipient,
          amount,
          asset: "USDT",
        },
      ]),
    };
  });
}
const send = (v: unknown) => process.stdout.write(JSON.stringify(v) + "\n");
const [, , mode, raw] = process.argv;
if (mode === "mcp") {
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) {
    let id: string | number | null = null;
    try {
      const msg = JSON.parse(line);
      if (msg.id === undefined) continue;
      id = msg.id;
      let result;
      switch (msg.method) {
        case "initialize":
          result = {
            protocolVersion: "2025-06-18",
            capabilities: { tools: {} },
            serverInfo: { name: "anomapay-agent-desk", version: "1.0.0" },
          };
          break;
        case "ping":
          result = {};
          break;
        case "tools/list":
          result = {
            tools: tools.map(([name, description, inputSchema]) => ({
              name,
              description,
              inputSchema,
            })),
          };
          break;
        case "tools/call": {
          try {
            const data = {
              ...(await call(msg.params.name, msg.params.arguments ?? {})),
              ...envelope,
            };
            result = {
              content: [{ type: "text", text: JSON.stringify(data) }],
              structuredContent: data,
            };
          } catch {
            result = {
              isError: true,
              content: [
                {
                  type: "text",
                  text: JSON.stringify({
                    ...envelope,
                    error: "Invalid or unauthorized request",
                  }),
                },
              ],
            };
          }
          break;
        }
        default:
          send({
            jsonrpc: "2.0",
            id,
            error: {
              code: -32601,
              message: "Method unavailable",
              data: envelope,
            },
          });
          continue;
      }
      send({ jsonrpc: "2.0", id, result: { ...result, _meta: envelope } });
    } catch {
      send({
        jsonrpc: "2.0",
        id,
        error: { code: -32600, message: "Invalid request", data: envelope },
      });
    }
  }
} else {
  try {
    const result =
      mode === "approve" || mode === "reject"
        ? await human(raw, mode === "approve")
        : mode === "decisions"
          ? { events: read().events }
          : mode
            ? await call(mode, JSON.parse(raw ?? "{}"))
            : {
                tools: tools.map((t) => t[0]),
                human: "approve or reject <id> in an interactive terminal",
              };
    send({ ...result, ...envelope });
  } catch {
    send({
      ...envelope,
      error:
        "Invalid input, unavailable queue or interactive confirmation required",
    });
    process.exitCode = 1;
  }
}
