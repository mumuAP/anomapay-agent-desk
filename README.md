# AnomaPay Agent Desk

**Pay three AI workers for a research report. See how much an outsider can learn.**

[Open the desk](https://mumuap.github.io/anomapay-agent-desk/) · [Play the demo](https://mumuap.github.io/anomapay-agent-desk/?demo=auto) · [Step through manually](https://mumuap.github.io/anomapay-agent-desk/?demo=step) · [Demo video](https://mumuap.github.io/anomapay-agent-desk/demo.mp4)

Public ERC-20 payroll exposes an agent team's rates and working relationships. Agent Desk lets a client-facing Boss Agent pay researchers, writers and translators through shielded notes. Compare a worker's receipt with an observer's record, then decide how much to share with an auditor.

This independent BNB Privacy Hackathon entry explores the **AnomaPay** track. The agents are scripted roles in a browser demonstration. No LLM service, wallet, live funds or chain connection is needed.

![Settlement desk with public and private views](screenshots/local-desk.png)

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
| Receipts | Each worker's storage key encrypts and authenticates their receipt with SDK AES. Decrypted notes are only shown in that worker's view. |
| Ledger and agents | Simulated tasks, whole-unit demo USDT, local timestamps, placeholder contracts and a pool held in memory. No economic value. |
| Network | No backend calls, proof generation, broadcast or settlement. Live Mode explains prerequisites and offers redacted Parameters for inspection only. |

## Privacy model

The public view exposes deposit and withdrawal edges, including amounts, addresses and times. Internal transfers expose opaque tags. The boss can inspect its own payments and release selected details. Each worker has a separate balance and receipt. The auditor starts with no disclosures.

All roles share one browser runtime. The role switcher teaches visibility and cannot isolate users from a person controlling that browser. Use only fictional task data. Exports omit nullifier keys but still reveal payment details. [Architecture, threat model and sources](docs/PRIVACY_AND_ARCHITECTURE.md)

## Run locally

Use Node 24 and npm 11 as tested. The Anoma SDK requires Node 22 or newer. Use a secure context such as localhost for Web Crypto.

```sh
npm ci
npm run dev
```

For production checks, stop the dev server and run the following. Playwright uses installed Chrome on Windows. If missing, run `npx playwright install chromium` first or set `BROWSER_CHANNEL=msedge` for installed Edge.

```sh
npm test
npm run build
npm run e2e
npm run e2e -- https://mumuap.github.io/anomapay-agent-desk/
```

The local browser test starts and stops Vite preview. It checks desktop and mobile, real downloads, role switching, error handling and both demo modes. Screenshots are written under `screenshots/`. The Node-only WASM loader handles file URLs in Vitest. ARM bindings may emit Node DEP0151. Vite may report client directives in the icon library.

**Stack** · React 19.3.1, TypeScript 5.9.3, Vite 8.4.4, @anomaorg/anoma-app-sdk 2.0.1, @anomaorg/arm-bindings 2.0.0, Vitest and Playwright. The main branch holds the source. The gh-pages branch serves the tested static dist files and a .nojekyll marker.

## Prior work

The same author previously explored a boss paying worker agents in Veil Agent Pay for the Zama track. This entry was written independently for AnomaPay. It reuses no contracts or code from that project. New work includes the shielded resource lifecycle, local ARM parameter compiler, address lab, encrypted receipts, six role views, selective disclosures and interactive privacy comparison.

Built with AI assistance (OpenAI Codex), as welcomed by the track. Independent hackathon entry, not affiliated with Anoma or BNB Chain.

[Demo script](docs/VIDEO_SCRIPT_3MIN.md) · [Submission draft](docs/SUBMISSION_COPY.md) · [MIT license](LICENSE)
