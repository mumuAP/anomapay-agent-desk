# Privacy and architecture

## The boundary

The browser downloads a static React application and the ARM WebAssembly module. Everything from key generation through the last withdrawal happens locally. The pool is a teaching model. It has no synchronized state, consensus, fee market, transaction hashes or proof verification.

```text
Browser memory
  Temporary identities → Pay Addresses → validated receivers
  Form inputs → balance checks → ARM compiler → resource checks
                                      ↓
                      encrypted receipts + local event history
                                      ↓
        public projection     private views     optional disclosure
```

## One round, end to end

1. **Identity.** `initSdk` loads Rust-WASM. `createUserKeyring` makes four independent demo identities. `getPayAddressFromKeyring`, `isValidPayAddress` and `decodePayAddress` power the address lab. Truncated hex fields identify public keys and the nullifier key commitment. The checksum detects accidental damage. It cannot prove who owns a valid address. The seed exercise calls `createUserKeyringFromIkm` twice on the same fresh input and salt. It never accepts a real seed.
2. **Shield.** `TransferLogic.init` takes the public BSC transfer logic verifying key from the pinned configuration. `createMintResources` and `TransferBuilder.buildMintParameters` wrap a placeholder EVM input into a persistent resource for the boss. The consumed input is ephemeral. Its Permit2 data is deliberately invalid. We show no spend authorization for this step.
3. **Pay.** The app checks amounts and verifies each public address against its intended worker. It supplies all remaining sender notes to `ParametersDraftResolver.build` after one `addReceiver` per selected AnomaAddress. `PayloadBuilder.withAuthorization` signs the action locally before `build`. The resolver handles change. A 100-unit input with 30, 20 and 10 in payments creates four notes including 40 in change.
4. **Recognize and reconcile.** `getConsumedResources` and `getCreatedResources` enumerate the action. `Resource.decode`, `commitment` and `nullifier` produce real tags. A commitment identifies a created resource. A nullifier marks consumption. They do not identify an agent in the public display. `getOwnedCreatedResources` matches persistent outputs to each agent's encryption public key in the local witness. This is a membership check over local data. No indexer is queried. A mismatch between the unspent notes and the ledger cancels the update.
5. **Receipt.** `aesEncrypt` encrypts a completion message under the worker's storage key. Only the corresponding worker view calls `aesDecrypt`. The task and amount are also ordinary accounting fields visible to the boss. Receipt encryption does not conceal those fields from their creator.
6. **Withdraw.** An EvmAddress receiver spends that worker's note through the same resolver and signing path. Withdrawing 10 from 30 creates one ephemeral unwrap and 20 in private change. Withdrawing the full balance leaves no change. The public pool falls by 10 in the first example. Internal payouts never change that total.

The local chain descriptor uses BSC ID 56, a pinned public BSC forwarder, adapter and logic key, zero simulated fees, 18 USDT decimals and no RPC URL. Amounts must be positive decimals up to one million, with at most 18 places, stored as canonical strings and converted to bigint base units. Multiple deposits can fund a single payout. The SDK selects spendable notes. Public configuration refresh and optional BSC bytecode checks run separately on user action. The endpoints see the browser IP. Neither request carries a payment or keyring. Reset rotates identities and starts a fresh ledger. The browser retains the desk’s UTC daily total, day, daily cap and pause flag in localStorage. It uses no persistent browser key storage, wallet or analytics.

## Decisions before payment

**Policy.** The boss can change caps, authorization expiry, threshold and approved contact addresses. Recipient caps count the current ledger’s UTC-day payouts to that address. A 60-second split check uses recent payments across senders. The inbox stores paid IDs in separate browser entries. Local QR generation encodes the readable request in the URL fragment. The recipient browser clears this fragment after parsing, but sharing the link or image discloses its contents. Every selected worker must match its current full Pay Address. Regenerating or restoring a different address requires re-approval in the allowlist. Emergency pause blocks manual and automatic payouts, including approval release. Workers may still withdraw their own notes.

The per-payment cap applies to each worker. The daily cap includes completed payments and the proposed whole batch. Pending and rejected orders use no budget. Withdrawals never replenish the budget. The desk shares one budget across identities and tabs on this origin in a browser profile. The localStorage entry `anomapay-agent-desk.guardrails.v1` holds only the UTC date, spent amount, daily cap and pause flag. Reset, reload, autoplay and restoring an identity preserve these values. At UTC midnight only the spent amount resets, using the browser clock. A new payout reads the current budget before authorization and checks again after compilation. If storage cannot be read or written, the payout does not enter the ledger. This is a browser demo. Simultaneous tabs have no transactional lock, and clearing site data or switching browsers removes the protection. Other policy settings are session-only.

**Approval.** If any payment exceeds the approval threshold, the whole batch waits. The queue holds one pending batch with fixed workers, addresses, tasks and amounts. Approval rechecks the snapshot, balance, pause, limits and allowlist. Reject returns to the editable form. The button models a human decision within the shared tab. There is no authenticated second operator.

**Privacy preview.** The red comparison maps the boss to individual EVM addresses and prices using demo addresses. The green side runs the real resolver and unsigned payload builder against the current notes. It returns only commitments and nullifiers. The compiler builds a fresh authorized action after acceptance. Output tags can change. The public pool has zero net change for an internal payout.

## Note-bound receipts (v2)

The sender signs the exact body with the ARM authority key and the domain AgentDesk.Note.v2. Export reveals that note’s amount, opening randomness, recipient and issuer. Verification recomputes the token label from BSC USDT and the forwarder, the value reference from authority and encryption public keys, the nullifier key commitment and the ARM commitment. SHA-256 hashes UTF-8 leaf: plus the commitment hex and node: plus two child hex strings. Odd levels duplicate the last digest. Siblings are hashes only. The root commits to the locally created outputs, including change. The proof establishes consistency with an issuer-selected root. It cannot establish inclusion in a network ledger or payment finality.

## Signed disclosure and independent verification

A temporary Web Crypto Ed25519 key signs a versioned local claim, random receipt ID, unit and issuer public key. This separate signing key is non-extractable. The boss can disclose total and count across settled batches. A worker or boss can disclose that a particular payment met the fixed minimum of 20, with no task, individual value, team total or recipient in that file. Multiple exports of the same event are possible. The signing key links exports within a round.

Verify Receipt checks the exact exported JSON representation, field schema and signature. Changes to formatting also fail. Switching roles clears the quick-load shortcut. Pasted receipts work in a different session, where the verifier labels the signer external. Check that issuer key through an independent channel before relying on it. Anyone can create their own signing key. A signature authenticates the issuer's statement. It provides no proof of ledger inclusion, zero-knowledge range proof or chain finality. Exported statements cannot be revoked. This panel is separate from the Pay Address checksum test.

Before a later export to the same audience, a local check estimates what the new receipt plus earlier exports to that audience can reveal together. A public total of 60 across three payments plus two disclosed amounts reveals the third. Two ARM note receipts can link one issuer. The check suggests a summary or fewer fields. It is a local warning only and cannot revoke files already exported. It does not measure anonymity-set size or chain-level privacy.

## Encrypted backup and settlement adapters

**Backup.** The browser packs each keyring into five 32-byte binary fields in a fixed sequence. It derives an AES-256-GCM key with PBKDF2-HMAC-SHA-256, 600,000 iterations and a fresh 16-byte salt. Encryption uses a fresh 12-byte IV, a 128-bit authentication tag and the format identifier as associated data. Only the version, iteration count, salt, IV and ciphertext with tag go into JSON. Temporary binary buffers are cleared after use. JavaScript cannot guarantee complete memory erasure.

Use a unique 12–256 character passphrase and keep it separate from the encrypted file. A weak passphrase puts every identity in the backup at risk. There is no recovery service. Restore authenticates the file, reconstructs the four identities and validates distinct Pay Addresses before replacing any identity. A wrong passphrase or damaged file leaves the current team intact. Restore is available before a deposit. Backups exclude the local ledger, limits, approvals, disclosure settings and Ed25519 receipt key.

**Settlement.** The default LocalArmAdapter checks policy before signing. The app adds the returned result to its in-memory ledger only on success. LiveAnomaPayAdapter rejects missing backend URL, indexer URL or credentials. Even a complete configuration fails closed because no verified connector exists. Live Mode only checks readiness. It cannot submit requests or route a failed live payment to local settlement.

## Agents and replay

An inbox request is a proposal. The desk rechecks address eligibility, budget, per-recipient limits, authorization expiry and recent splits before a human authorizes the batch. It reserves the UUID locally before compiling. Reload preserves paid UUID markers. Decisions exported from the inbox reveal public addresses, amounts, status and timestamps. The separate CLI and MCP store is described in [Agent API](AGENT_API.md). External notes are held by recipients outside this browser. Local worker views include incoming transfers from peers. Boss disclosures cover only boss payouts.

## Who sees what in the interface

| View | Public edges and tags | Private payments | Receipt plaintext | Parameter inspection |
| --- | --- | --- | --- | --- |
| Boss Agent | Yes | Own batch and change | No | Deposit and payout |
| Research | Yes | Own income and balance | Own only | Own withdrawals |
| Summary | Yes | Own income and balance | Own only | Own withdrawals |
| Translation | Yes | Own income and balance | Own only | Own withdrawals |
| External Observer | Yes | None | None | None |
| Auditor | Omitted from this view | Only released totals or selected entries | None | None |

The auditor projection starts empty. The boss can release count and total together or release individual tasks and amounts. Unchecking an item removes it from the interface. It cannot revoke knowledge already acquired. A single payment total may identify that payment. A successful new batch clears those grants. Signed JSON exports are a separate action.

## Threat model and limits

- A passive observer can compare deposit and withdrawal addresses, values and timing. The public pool total and number of tags provide further clues. Unique amounts, quick exits and small pools can weaken privacy. The example public feed is illustrative and has no chain connection.
- The six views share a JavaScript context. A person using developer tools, injected code, a malicious browser extension or anyone switching roles could inspect information outside one view. Do not enter real payroll, secrets or personal data. Reset drops application references and cannot promise memory erasure.
- Real proving and transaction services may see the witness data supplied to them, including amounts and counterparties. That trust boundary differs from what an on-chain observer sees. Authority signing keys stay with the client. This demo generates no proofs and sends no witness.
- **Live Mode** is explanatory. A future integration would need authorized Heliax backend, indexer and Envio access, verified chain configuration, wallet authorization, synchronized notes, proof handling and settlement checks. Raw SDK Parameters include secret nullifier material. Inspection and download omit it, leaving a non-submittable JSON copy with decimal strings for bigints. Even that copy can expose payment information. Keep it private.

## Primary references

- [W3C Web Cryptography API](https://www.w3.org/TR/webcrypto/) defines the browser primitives used for encrypted backups and receipt signatures.

- [AnomaPay introduction](https://docs.anoma.net/anoma-pay-introduction) describes the shielded pool and public balance.
- [Privacy guarantees](https://docs.anoma.net/anoma-pay-privacy-guarantees) distinguishes internal transfers from visible boundaries.
- [Security, compliance and trust model](https://docs.anoma.net/anoma-pay-trust-model) explains proving-service visibility.
- [Architecture overview](https://docs.anoma.net/anoma-pay-architecture) describes how the live transaction and proving services interact.
- [SDK 2.0.1](https://www.npmjs.com/package/@anomaorg/anoma-app-sdk/v/2.0.1) is the implementation reference for this build.
