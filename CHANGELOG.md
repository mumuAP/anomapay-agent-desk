# Changelog

## Unreleased · Round six

- Check cumulative disclosure before a later receipt export to the same auditor, employee or outsider. Warn when combined files can reveal a remaining amount or link one ARM signer. The warning is local and cannot revoke exported files.
- After a batch is approved, list each payment for manual completion in the official AnomaPay app, with Pay Address, fingerprint, amount, asset and a prefilled official pay link. Settlement in this desk remains simulated.
- Accept fractional demo amounts in the browser, CLI and MCP, and show how quickly the daily and recipient limits are being used.

## Unreleased · Round five

- Add an adversarial lab on the live page: 31 fixed scenarios and a seeded 200-request sweep run through the Agent inbox checks.
- Add a sixth judge tour step for the adversarial lab.
- Update the README unit test count from 32 to 40.

## Round four

- Add a judge tour checklist on the live page, opened by `?judge=1`.
- Add a read-only live BSC mainnet panel for the AnomaPay shielded pool state, with a fallback public RPC and strict response checks.

## Agent intents

- Compile using the public BSC snapshot and scale whole demo USDT into 18-decimal base units. Check configuration and contract bytecode on demand.
- Add contacts, repeat deposits, multi-note selection, worker forwarding, edge reminders and validated CSV batches.
- Open one ARM note with an authority signature and a local Merkle path. Continue to verify older signed statements.
- Review signed or unsigned requests, draft with English or Chinese rules, set recipient limits and export decisions.
- Run the local CLI or six read-only and proposal tools over MCP stdio. Human decisions stay outside MCP.
- Share a payment request using an offline-generated QR code and a URL fragment.
- Provide an inactive CI example in ci/github-actions-ci.yml. No deployment steps.

## Previous demo

- Added policy controls with persistent daily spend and pause, signed statements and encrypted identity backups. The demo-v2.mp4 recording covers this version.
