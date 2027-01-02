# Agent Desk local API

Use Node 24 and npm ci. Run commands in the checkout. This is a local simulation. No secrets, wallet or remote services are required. Use only synthetic purposes. An agent with arbitrary shell access is outside this trust model.

## CLI and stdio

```powershell
npm.cmd run cli
npm.cmd run --silent cli -- validate_address '{"address":"REPLACE_WITH_PUBLIC_PAY_ADDRESS"}'
npm.cmd run --silent cli -- create_request '{"recipient":"REPLACE_WITH_PUBLIC_PAY_ADDRESS","amount":"25.5","purpose":"Research report"}'
npm.cmd run --silent mcp
npm.cmd run smoke
```

For protocol clients use silent mode to remove npm's banner. The example below starts the exact same program directly. Update the checkout path for another computer.

```toml
[mcp_servers.anomapay_desk]
command = "node"
args = ["--import", "tsx", "agent/desk.ts", "mcp"]
cwd = 'C:\work\anomapay-agent-desk'
```

The local server uses newline-delimited JSON-RPC 2.0 over stdio and MCP revision 2025-06-18. It implements initialize, ping, tools/list and tools/call. It advertises no wallet, approval or policy-editing capability. Application results carry settlement = local-simulation and txHash = null. Protocol replies include the same metadata. Node dependency warnings go to stderr.

| Method | Input | Result |
| --- | --- | --- |
| validate_address | address | Pay Address checksum status |
| create_request | recipient, amount, purpose | Unsigned request expiring in 15 minutes |
| preflight | request | Expiry, budget, approval and replay checks, plus local daily and recipient usage pace |
| propose | request | Pending proposal or blocked result |
| status | id | Pending, approved, rejected or unknown |
| verify_receipt | receipt (original JSON string) | v1 or v2 verification status |

## Request v1

Use the request object from create_request, or copy a signed sample from the web inbox. Wrap it as the request field for preflight and propose. It contains a random UUID v4 id, version 1, a recipient Pay Address, USDT contract in token, a positive canonical decimal amount with up to 18 places, purpose of 1–64 characters, ISO UTC expires with milliseconds, settlement and txHash. Optional signature is the recipient's ARM authority signature under AgentDesk.Request.v1 over UTF-8 JSON without signature. Keep original field order. A valid signature does not authorize spending.

## Human boundary

Use a separate interactive terminal. Only a human should run the following commands and type the full ID after reviewing the request.

```powershell
npm.cmd run --silent cli -- approve REQUEST_UUID
npm.cmd run --silent cli -- reject REQUEST_UUID
npm.cmd run --silent cli -- decisions
```

The queue lives in the ignored .local/agent-queue.json under the working directory. It contains public payment requests and decision metadata, which may still be sensitive. No keyring is stored. CLI and MCP share this queue. A file lock serializes updates. The CLI checks a 50 per-payment and 100 daily limit, flags combined requests over 30 within 60 seconds to the same recipient, and requires manual confirmation for every proposal. Human approval compiles a fresh synthetic deposit and a payout locally, then prints a manual payment list for the official AnomaPay app. That list is waiting for manual payment and does not settle funds. Only the approval decision survives. No persistent spendable funds exist.

The browser is a separate simulation with its own contact allowlist, authorization expiry, limits and review queue. Browser approval requires the Web Locks API on a secure origin (HTTPS or localhost). An exclusive lock protects each request ID across tabs. Paid IDs persist in that browser origin. A closed tab mid-approval may leave the ID reserved to prevent accidental replay. Decisions can be downloaded as JSON. Replay protection is scoped to each store. Do not import the same request into independent simulations expecting global deduplication. Anyone controlling the local machine can alter files or simulate an interactive terminal. Use OS isolation for untrusted agents.
