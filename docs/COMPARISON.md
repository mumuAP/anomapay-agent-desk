# How AnomaPay Agent Desk compares

Source review of the public READMEs and HackQuest pages of four other AnomaPay-track projects on 31 December 2026. The other projects were not independently tested. This describes documented approaches, not a ranking, and later revisions may differ.

| Project | Documented focus | Identity and settlement as documented |
| --- | --- | --- |
| AnomaPay Agent Desk (this project) | Multi-worker payouts with six role views, a human-approved agent inbox, CSV batches, signed note receipts, a local CLI and MCP. | Anoma SDK identities and local ARM compilation in the browser. Simulated ledger and settlement. |
| [PrivatePay Agent](https://github.com/1492820482/privatepay-agent/blob/8c6d588283b75b93635e6cd6adb9198dc0702e85/README.md) | Bilingual English and Chinese chat for creating payment links and QR codes, comparing privacy, and sharing field-by-field receipts. Aimed at creators and freelancers. | Simulates the AnomaPay Pay Address flow in a single-file browser app. Simulated settlement. |
| [ShieldLeash](https://github.com/robetz1487/shieldleash/blob/d722333b7d310498afca6ec86eeff8b68405a7e7/README.md) | Owner-set policies with expiry, revocation and pause, an approval queue, an audit log and English or Indonesian decision explanations. | Anoma SDK address tools in the browser, with a labeled fallback. Shielded sending is documented as pending. |
| [PayAgent](https://github.com/agungvg/payagent-anomapay/blob/036d1fa5e68efae549c32144194fe57f88d3e8dc/README.md) | Recurring private payouts, spending guardrails, a human approval queue and selective-disclosure receipts, through web, CLI and MCP. | Anoma SDK identities. Simulated, labeled settlement; fails closed without backend credentials. |
| [Senyap Agent](https://github.com/buahrasa01-hub/senyap-agent/blob/521d4e392f5313694e3557d351bb884ba2ed8d98/README.md) | Indonesian and English payment drafting, a pre-send privacy Leak Guard, CSV payroll, recurring schedules and payment links. | Offline app with its own address validator; separate local runs with the real SDK. In-app settlement is simulated, and the README reports a batch-commitment anchor on BSC testnet. |

## Sources and differences

- **PrivatePay Agent:** [README](https://github.com/1492820482/privatepay-agent/blob/8c6d588283b75b93635e6cd6adb9198dc0702e85/README.md) · [HackQuest](https://www.hackquest.io/projects/PrivatePay-Agent). Turns an English or Chinese chat message into a payment link and QR code, shows what public and private transfers reveal, and creates a receipt with individually disclosed fields. It is a static site with no build step.
- **ShieldLeash:** [README](https://github.com/robetz1487/shieldleash/blob/d722333b7d310498afca6ec86eeff8b68405a7e7/README.md) · [HackQuest](https://www.hackquest.io/projects/ShieldLeash). A deterministic policy engine returns allow, needs approval or blocked. Policies include transaction and daily limits, an allowlist, an approval threshold and expiry. Telegram approvals and recurring payouts are listed as roadmap items.
- **PayAgent:** [README](https://github.com/agungvg/payagent-anomapay/blob/036d1fa5e68efae549c32144194fe57f88d3e8dc/README.md) · [HackQuest](https://www.hackquest.io/projects/PayAgent). Agents propose payouts through five MCP tools, and settlement requires human approval. Its documented interfaces are a web demo, CLI and MCP server, and it includes recurring payment plans.
- **Senyap Agent:** [README](https://github.com/buahrasa01-hub/senyap-agent/blob/521d4e392f5313694e3557d351bb884ba2ed8d98/README.md) · [HackQuest](https://www.hackquest.io/projects/Senyap-Agent-%E2%80%94-Private-Payment-Agent-with-Leak-Guard). Works offline and parses Indonesian and English phrases, including payroll lists and equal splits. Its Leak Guard checks memos, amounts, address reuse and timing. Its CSV import supports quoted fields, whereas Agent Desk accepts plain CSV without quoting.
- **AnomaPay Agent Desk:** uses Anoma SDK 2.0.1 and ARM Rust-WASM in the browser to derive identities and compile deposits, multi-recipient payouts with change, and unwraps. Workers, the boss, an auditor and an outside observer can inspect different views of the same simulated round. See [architecture and privacy](PRIVACY_AND_ARCHITECTURE.md) and [agent tools](AGENT_API.md).

None of the four reviewed READMEs describes completed live AnomaPay settlement. Agent Desk also generates no proofs and broadcasts nothing; its receipts establish the integrity of local statements. See [what is real vs simulated](../README.md#what-is-real-vs-simulated).

## Newer agent-payment entries (reviewed 1 January 2027)

Two agent-payment entries joined the AnomaPay track on 31 December 2026 and 1 January 2027. Their public HackQuest descriptions and repositories were read, not independently tested.

| Project | Documented focus | Settlement as documented |
| --- | --- | --- |
| [VeilCap](https://github.com/isnoop4/veilcap-anomapay) · [HackQuest](https://www.hackquest.io/projects/VeilCap) | A deterministic policy engine outside the LLM: per-call cap, daily cap with splits counted, vendor allowlist, token list and expiry. Five attack scenarios and a seeded 50-scenario harness reporting 0 violations. 7 tests. | No funds move; settlement needs Heliax backend credentials and mainnet funds. |
| [Agent Spend Desk](https://github.com/watzthasoon/anomapay-agent-desk) · [HackQuest](https://www.hackquest.io/projects/Agent-Spend-Desk) | Agent proposes, policy decides (per-transaction and daily caps, allow/deny lists, velocity, replay guards), human approves above a threshold. Salted-commitment receipts, a red-team lab and an audit log. 22 tests. | Settlement labeled pending backend credentials; no fake transaction hashes. |
| [PardaPay](https://github.com/saaalaaa47-create/pardapay) · [HackQuest](https://www.hackquest.io/projects/PardaPay-%E2%80%94-Rate-private-payment-pakka) | Private payment counter for vendors and freelancers: WhatsApp request links, in-browser Pay Address with checksum checks, selective-disclosure records. 20 tests. | Shielded settlement happens in AnomaPay; the app never holds funds. |

Agent Desk already had caps, allowlists, split-payment review, replay protection and signed receipts. Round five adds a visible adversarial lab so a judge can see those rules attacked in one click, as these entries do. Unlike a policy-only desk, Agent Desk also compiles real ARM resources for deposits, multi-recipient payouts with change and unwraps, and shows six role views of the same round.
