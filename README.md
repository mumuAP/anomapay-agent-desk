# AnomaPay Agent Desk

**Pay three AI workers for a research report. See how much an outsider can learn.**

[Open the desk](https://mumuap.github.io/anomapay-agent-desk/) · [Judge tour](https://mumuap.github.io/anomapay-agent-desk/?judge=1) · [Play the demo](https://mumuap.github.io/anomapay-agent-desk/?demo=auto) · [Step through manually](https://mumuap.github.io/anomapay-agent-desk/?demo=step) · [Demo video: round three](https://mumuap.github.io/anomapay-agent-desk/demo-v3.mp4) · [Previous demo video: guardrails, receipts and backups](https://mumuap.github.io/anomapay-agent-desk/demo-v2.mp4) · [Original demo video](https://mumuap.github.io/anomapay-agent-desk/demo.mp4)

Public ERC-20 payroll exposes an agent team's rates and working relationships. Agent Desk lets a client-facing Boss Agent pay researchers, writers and translators through shielded notes. Compare a worker's receipt with an observer's record, then decide how much to share with an auditor.

This independent BNB Privacy Hackathon entry explores the **AnomaPay** track. The agents are scripted roles in a browser demonstration. No LLM service, wallet, live funds or chain connection is needed.

## Judge quick path

About five minutes, plus dependency installation for the local tests. No wallet or funds are needed. The live site is a local simulation; see [what is real vs simulated](#what-is-real-vs-simulated).

1. **Watch the [round-three demo video](https://mumuap.github.io/anomapay-agent-desk/demo-v3.mp4)** (2:24), or skim it before trying the site.
2. **Open the [live desk](https://mumuap.github.io/anomapay-agent-desk/).** Shield 100 demo USDT, click **Pay privately**, and view the round as Research and External Observer, following the [one-minute tour](#one-minute-tour).
3. **Check a receipt.** After paying, export a receipt as described under [signed receipts](#try-the-controls) and open **Verify Receipt**. Use **Tamper 1 character** to check that verification fails.
4. **Review an agent request.** The demo daily cap is 100. In a fresh browser profile, shield 100 demo USDT, expand **Agent inbox · review requests** and click **Load sample request**. Inspect the policy checks, then choose **Approve request** or **Reject request**.
5. **Run the tests:** from the repository root (Node.js 24, npm 11), run `npm ci` once, then `npm test` to run the 49 unit tests. See the [CLI and MCP guide](docs/AGENT_API.md) for the agent tools.

![Settlement desk with public and private views](screenshots/local-desk.png)

## Round six

- **Cumulative disclosure check.** Before a later receipt or ARM note export to the same auditor, employee or outsider, the desk estimates what the new file plus earlier exports to that audience can reveal together. Example: a public total of 60 across three payments, plus disclosure of two of them, reveals the third. Multiple ARM receipts can also link the signer. The desk warns and suggests a summary or fewer fields. This is a local warning and cannot revoke files already exported.
- **Manual AnomaPay list.** After a batch is approved, each payment is listed with recipient Pay Address, fingerprint, amount and asset, marked waiting for manual payment. The official app supports a prefilled pay link and QR. The user still confirms and pays in AnomaPay. This does not replace settlement, which remains simulated here.
- **Fractional amounts and limit pace.** Browser, CLI and MCP accept the same decimal amounts. Guardrails show how quickly the daily limit and each recipient limit are being used. Pace figures are a local estimate from this browser clock.

## Round five

- **Adversarial lab on the live page.** Expand **Adversarial lab · attack the payment policy** and press **Run adversarial lab**. It runs 31 fixed scenarios through the same functions the Agent inbox uses (`parseIntent`, `review`, `assess` and the English/Chinese sentence drafter `phrase`): 3 legitimate requests, 22 attacks on requests and policy, and 6 drafting cases, including instructions hidden in a sentence. It then runs a seeded sweep of 200 random requests checked against an independent oracle. On the live site the result is 28/28 attacks stopped or flagged, 3/3 legitimate requests kept, and 0 violations and 0 wrongly blocked of 200. Each row shows the scenario, the expected outcome and the actual outcome with the failed checks.
- Attacks covered: over the per-payment cap, replay of an approved or paid request ID, expired request, emergency pause, ended authorization, unknown recipient, contact removed from the allowlist, daily cap, recipient cap, split payment (flagged for human review), insufficient balance, self-payment, amount or recipient changed after signing, forged signature, other token, fake transaction hash, damaged Pay Address, malformed amount, injected extra field and control characters in the purpose. Valid fractional amounts are accepted.
- The lab uses its own demo identities and history. It does not change the desk, its saved request markers or the daily usage, and nothing is signed or sent. It checks the desk's local rules; it is not a statement about AnomaPay settlement, which the desk does not perform.
- The judge tour gained a sixth step, **Attack the payment policy**.
- Why: newer agent-payment entries on the track, VeilCap and Agent Spend Desk, show judges an adversarial or red-team run of their policy. See [the comparison](docs/COMPARISON.md).

## Round four

- **Judge tour on the live page.** [Open the judge tour](https://mumuap.github.io/anomapay-agent-desk/?judge=1). In round five it became a checklist of six steps, each tagged with the track criterion it shows: play the round, compare the role views, check and tamper a receipt, review an agent request, read the live pool, and run the adversarial lab. Ticks are saved only in this browser (`anomapay-agent-desk.judge-tour`). Without `?judge=1` the panel starts collapsed.
- **Live BSC mainnet pool state.** Expand **Live BSC mainnet · AnomaPay shielded pool** and press **Read live pool state**. The page reads, at one block, the AnomaPay ProtocolAdapter's `commitmentCount`, `commitmentTreeDepth`, `commitmentTreeCapacity`, `latestCommitmentTreeRoot` and `paused`, plus the USDT balance of the ERC-20 forwarder. It uses public RPC endpoints (`bsc-dataseed.bnbchain.org`, falling back to `bsc-rpc.publicnode.com`), checks that the chain ID is 56, and rejects malformed return data. Nothing is signed or sent. No request is made until you press the button. These are public records of the live protocol; Agent Desk did not create them, and its own payouts remain a local simulation. AnomaPay publishes no public BSC testnet, and live settlement needs Heliax backend access, so the desk stays fail-closed in Live Mode.

## Round three

The hosted site includes these controls, and [demo-v3.mp4](https://mumuap.github.io/anomapay-agent-desk/demo-v3.mp4) shows them. Open **Agent inbox**, load a request, inspect each check and approve or reject. [CLI, stdio MCP and Codex configuration](docs/AGENT_API.md) use tsx 4.20.6 (MIT).

| Judging criterion | What to try |
| --- | --- |
| AnomaPay integration | Check BSC settings, spend two notes, verify a signed note opening. |
| Real user value | Review an expiring request and a possible split payment before releasing a batch. |
| Ease of use | Try the default workers or add a public Pay Address. No wallet setup. |
| Quality of result | Run unit, browser and MCP tests including negative cases. |

## BSC configuration

Local simulation uses the [public BSC configuration](https://pay.v2.prod.heliax.app/configuration/all) captured on 2026-12-29, including USDT with 18 decimals. The form, CLI and MCP accept decimal demo amounts with up to 18 places. Arithmetic uses bigint base units. Refresh checks the official endpoint on demand. Changed parameters require a reviewed snapshot update to keep the note domain stable. Synthetic wallets and placeholder Permit2 remain. No proofs, broadcast or funds.

## Try the controls

- **Human guardrails.** Shield 100, then choose **Simulate blocked & pending**. Inspect the blocked address and limit checks. Toggle Emergency pause and try approving. Unpause and reject to keep the original batch. The default per-payment cap is 50, the UTC daily cap is 100 and payments above 30 need human review. The allowlist uses full Pay Addresses. Select **New payout batch** to spend remaining change.
- **Across reloads.** The UTC date, daily spend, daily cap and emergency pause are saved in localStorage for this site in this browser. Refreshing, changing demo identities and Reset keep these controls. Usage returns to zero at 00:00 UTC. Pause stays on until you switch it off. Replaying the demo also counts toward the daily cap. If needed, shield funds and adjust the daily cap in Human guardrails. The Agent inbox also stores a marker for each approved request ID (`anomapay-agent-desk.paid.<request id>`, `reserved` or `paid`) so the same request cannot be paid twice in this browser. The judge tour saves only its ticked steps. No keys, addresses or receipts are saved in localStorage.
- **Before you send.** Compare the public ERC-20 payment graph with the shielded view. Change an amount and inspect the unsigned ARM draft. A preview moves no funds.
- **Signed receipts.** Pay the default batch. As Boss Agent export 60 across three payments. As Research export only the statement that one payment was at least 20. Open **Verify Receipt** and load the last export or paste the original JSON. Choose **Tamper 1 character** to see verification fail. These signed local claims establish neither on-chain payment nor an independent range proof. Before a later export to the same audience, the desk estimates what the new file plus earlier exports can reveal together, such as a public total of 60 plus two disclosed payments revealing the third, or two ARM notes linking one signer. The warning is local and cannot revoke files already exported.
- **Manual AnomaPay list.** After a batch is approved, the desk lists each recipient Pay Address, fingerprint, amount and asset, marked **waiting for manual payment**. The live AnomaPay app accepts a prefilled pay link and QR of the form `/personal/pay/<data>` and a send link that prefills the address. Opening those links still requires the user to confirm and pay in AnomaPay. The list does not settle funds. Demo addresses in this desk are local identities.
- **Backups and settlement.** In Agent identities, use a unique passphrase to download an encrypted backup of all four demo identities. Restore before funding, then check the allowlist. The file excludes balances, history and receipt signing keys. Live Mode offers a readiness check and always blocks submission. There is no silent fallback to the simulator.

**Contacts & deposits** accepts an external nickname and valid Pay Address without the recipient's keyring. Add another deposit to combine notes. Use **Forward earnings** as a worker. Contacts are temporary. External outputs can be inspected but cannot be spent by this desk.

**ARM note receipts v2** bind one output to a sender Pay Address and local batch. Use the disclosure checkbox before export. Verify Receipt accepts both the original Ed25519 statements and new ARM receipts. See [verification boundaries](docs/PRIVACY_AND_ARCHITECTURE.md).

## One-minute tour

1. **0–10s** · Open Agent identities. Inspect a public Pay Address, tamper with a character and watch validation fail. Close the dialog.
2. **10–20s** · Shield 100 demo USDT as Boss Agent. The compiler creates the first persistent note. Keep all three tasks selected.
3. **20–30s** · Pay privately. The three workers earn 30, 20 and 10. The remaining 40 goes back to the boss as change. Scroll down and share only Total and count.
4. **30–45s** · Switch to Research. Decrypt the receipt. Withdraw 10 and check the 20 left in this worker's private view.
5. **45–60s** · Switch to External Observer. Open Public signals. The pool holds 90 and individual payouts stay hidden. Switch to Auditor to see three payments totaling 60. Reset for fresh identities.

## What is real vs simulated

| Feature | What actually happens |
| --- | --- |
| Identity | The SDK makes ephemeral keyrings, derives and validates Pay Addresses, decodes public fields, and demonstrates repeatable derivation. |
| Local ARM compilation | Real Rust-WASM resources for deposit, multi-recipient payout with change and EVM unwrap. The app computes commitments and nullifiers and signs spends with temporary authority keys. Deposit uses a placeholder Permit2 signature. |
| Receipts | ARM v2 opens one signed output with a Merkle path. Legacy v1 signs local claims. Each local worker's storage key encrypts and authenticates their completion message with SDK AES. Decrypted notes are only shown in that worker's view. |
| Ledger and agents | Simulated tasks, decimal demo USDT, local timestamps, synthetic wallet addresses and a pool held in memory. No economic value. |
| Agent tools | Local request validation, human decisions, replay checks and synthetic funding. No autonomous approval. |
| Network | Public configuration, read-only BSC bytecode checks and read-only live pool state (commitment count, tree root, depth, forwarder USDT balance) on request. No proving backend calls, proof generation, broadcast or settlement. Live Mode explains prerequisites and offers redacted Parameters for inspection only. |

## How Agent Desk compares

Descriptions of other AnomaPay-track projects come from their public READMEs, reviewed on 31 December 2026; links point to the reviewed revisions.

| Project | Documented focus | Identity and settlement as documented |
| --- | --- | --- |
| AnomaPay Agent Desk (this project) | Multi-worker payouts with six role views, a human-approved agent inbox, CSV batches, signed note receipts, a local CLI and MCP. | Anoma SDK identities and local ARM compilation in the browser. Simulated ledger and settlement. |
| [PrivatePay Agent](https://github.com/1492820482/privatepay-agent/blob/8c6d588283b75b93635e6cd6adb9198dc0702e85/README.md) | Bilingual English and Chinese chat for creating payment links and QR codes, comparing privacy, and sharing field-by-field receipts. Aimed at creators and freelancers. | Simulates the AnomaPay Pay Address flow in a single-file browser app. Simulated settlement. |
| [ShieldLeash](https://github.com/robetz1487/shieldleash/blob/d722333b7d310498afca6ec86eeff8b68405a7e7/README.md) | Owner-set policies with expiry, revocation and pause, an approval queue, an audit log and English or Indonesian decision explanations. | Anoma SDK address tools in the browser, with a labeled fallback. Shielded sending is documented as pending. |
| [PayAgent](https://github.com/agungvg/payagent-anomapay/blob/036d1fa5e68efae549c32144194fe57f88d3e8dc/README.md) | Recurring private payouts, spending guardrails, a human approval queue and selective-disclosure receipts, through web, CLI and MCP. | Anoma SDK identities. Simulated, labeled settlement; fails closed without backend credentials. |
| [Senyap Agent](https://github.com/buahrasa01-hub/senyap-agent/blob/521d4e392f5313694e3557d351bb884ba2ed8d98/README.md) | Indonesian and English payment drafting, a pre-send privacy Leak Guard, CSV payroll, recurring schedules and payment links. | Offline app with its own address validator; separate local runs with the real SDK. In-app settlement is simulated, and the README reports a batch-commitment anchor on BSC testnet. |

These projects serve overlapping but different users. PrivatePay Agent offers a chat entry for individual payments, ShieldLeash concentrates on delegated spending policy, PayAgent supports recurring payouts and agent tooling, and Senyap Agent scores privacy risks before sending. Agent Desk combines a team payout, different views for each participant, and human review of agent requests in one browser demo; it does not provide recurring payment schedules. See the [comparison notes and sources](docs/COMPARISON.md).

## Privacy model

The public view exposes deposit and withdrawal edges, including amounts, addresses and times. Internal transfers expose opaque tags. The boss can inspect its own payments and release selected details. Each worker has a separate balance and receipt. The auditor starts with no disclosures.

All roles share one browser runtime. The role switcher teaches visibility and cannot isolate users from a person controlling that browser. Use only fictional task data. Exports omit nullifier keys but still reveal payment details. [Architecture, threat model and sources](docs/PRIVACY_AND_ARCHITECTURE.md)

## Run locally

Use Node 24 and npm 11 as tested. The Anoma SDK requires Node 22 or newer. Use a secure context such as localhost and a modern browser with Web Crypto Ed25519 support for receipts.

```sh
npm ci
npm run dev
```

For production checks, stop the dev server and run the following. Playwright uses installed Chrome on Windows. If missing, run `npx playwright install chromium` first or set `BROWSER_CHANNEL=msedge` for installed Edge.

```sh
npm test
npm run build
npm run e2e
```

The local browser test starts and stops Vite preview on an available loopback port. It checks desktop and mobile, real downloads, role switching, error handling and both demo modes. New test screenshots are written under `.local/checks/` to preserve published examples. The Node-only WASM loader handles file URLs in Vitest. ARM bindings may emit Node DEP0151. Vite may report client directives in the icon library.

**Stack** · React 19.3.1, TypeScript 5.9.3, Vite 8.4.4, @anomaorg/anoma-app-sdk 2.0.1, @anomaorg/arm-bindings 2.0.0, Vitest and Playwright. The main branch holds the source. The gh-pages branch serves the tested static dist files and a .nojekyll marker.

## More local controls

- Shield funds before approving an inbox request. Try `pay Research 25 for the report` or `给 Research 25 用于报告`. These English and Chinese patterns use local rules. Review the address and purpose manually.
- **Show request QR** uses qrcode-generator 1.4.4 (MIT) locally. The fragment carries a readable request. The receiving browser opens it for review and clears the fragment. Confirm the address independently and add it to contacts if needed. A localhost link only works on the same device.
- **Batch payments** accepts plain CSV with an optional `address,amount,purpose` header. Add recipients first. One row per contact, up to 50, no formulas, quoting or embedded commas. Review all rows before approval.
- **Public edge** highlights matching amounts (within 5% or one unit), activity within five minutes, repeated wallets and unusual endings. These are heuristics.
- Expand **Snapshot** to check the adapter and forwarder with public BSC RPC. A code response does not establish contract identity or prove a payment. Offline checks can fail independently.
- [CI example](ci/github-actions-ci.yml) is inactive. See [changes](CHANGELOG.md).

## Known limitations

Amounts are decimal demo USDT with up to 18 places, parsed exactly in the browser, CLI and MCP. The ARM compiler uses bigint token units. Daily and recipient limit meters show spent, remaining and a local pace estimate. The browser, CLI and other machines do not share a ledger. No real funds or delivery to external addresses. Scope and trust limits are detailed in the API guide. Cumulative disclosure checks are local warnings only.

## Prior work

The same author previously explored a boss paying worker agents in Veil Agent Pay for the Zama track. This entry was written independently for AnomaPay. It reuses no contracts or code from that project. New work includes the shielded resource lifecycle, local ARM parameter compiler, address lab, encrypted receipts, six role views, selective disclosures and interactive privacy comparison.

Built with AI assistance (OpenAI Codex), as welcomed by the track. Independent hackathon entry, not affiliated with Anoma or BNB Chain.

[Demo script](docs/VIDEO_SCRIPT_3MIN.md) · [Submission draft](docs/SUBMISSION_COPY.md) · [MIT license](LICENSE)
