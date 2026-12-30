# HackQuest draft

**Project** · AnomaPay Agent Desk

**Track** · AnomaPay — Onchain Privacy Made Easy

**One line** · A private payout desk where a boss agent pays AI workers with AnomaPay shielded notes, reviews agent payment requests under human guardrails, and issues note-bound receipts.

## Description

A research team needs to pay three workers without publishing individual rates. Try the same round from six perspectives. Fund a simulated pool, edit the tasks, pay multiple workers at once and withdraw part of a worker's income. Compare public edges with a worker's encrypted receipt and the totals released to an auditor.

The browser uses Anoma SDK 2.0.1 and ARM Rust-WASM to create identities, validate addresses, compile actual resources and authorize spends. The app checks change and ownership against a local ledger. Demo funds, task completion, disclosure controls and public events are simulated. No wallet, proof service or chain submission is involved. The project was built with OpenAI Codex assistance.

## Round three

- Public BSC configuration: local compilation uses a dated snapshot (2026-12-29) of AnomaPay's public BSC settings, with 18-decimal USDT and bigint base units. Refresh checks the official endpoint on demand and falls back to the snapshot when offline.
- Contacts and deposits: add an external nickname and Pay Address without that recipient's keyring, add further deposits that combine notes, and let a worker forward earnings. Public-edge reminders are heuristics.
- Agent inbox: load or draft a signed or unsigned payment request (English or Chinese sentence rules), inspect each policy check, then approve or reject. Approved request IDs are remembered to block replay.
- Batch payments: paste plain CSV, see line-numbered errors, and approve the whole reviewed batch.
- ARM note receipts v2: open one note with the sender's authority signature and a local Merkle path, after disclosure consent. Older v1 statements still verify.
- Request QR codes are generated locally; the request travels in the URL fragment.
- Local CLI and six stdio MCP tools let an agent validate, draft, preflight and propose requests. Approval stays with a human in an interactive terminal.

Everything above runs as a local simulation. Live Mode stays fail-closed: it checks readiness and never submits.

## Links

- [Source code](https://github.com/mumuAP/anomapay-agent-desk)
- [Website](https://mumuap.github.io/anomapay-agent-desk/)
- X post · https://x.com/i/status/2133778274027290790
- Video · https://mumuap.github.io/anomapay-agent-desk/demo-v3.mp4
- Previous videos · https://mumuap.github.io/anomapay-agent-desk/demo-v2.mp4 · https://mumuap.github.io/anomapay-agent-desk/demo.mp4

## X draft

Who can see an AI team's pay? Try AnomaPay Agent Desk. Pay three agents, switch roles and compare a worker's receipt with the public view. Real Anoma SDK cryptography, simulated ledger. No wallet needed. #BNBChain https://mumuap.github.io/anomapay-agent-desk/

**Length** · 237 of 280 characters, counting the URL as 23. Draft only.
