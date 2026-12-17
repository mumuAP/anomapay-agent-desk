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
2. **Shield.** `TransferLogic.init` takes the legacy transfer logic reference without the hex prefix. `createMintResources` and `TransferBuilder.buildMintParameters` wrap a placeholder EVM input into a persistent resource for the boss. The consumed input is ephemeral. Its Permit2 data is deliberately invalid. We show no spend authorization for this step.
3. **Pay.** The app checks amounts and verifies each public address against its intended worker. It supplies the actual minted note to `ParametersDraftResolver.build` after one `addReceiver` per selected AnomaAddress. `PayloadBuilder.withAuthorization` signs the action locally before `build`. The resolver handles change. A 100-unit input with 30, 20 and 10 in payments creates four notes including 40 in change.
4. **Recognize and reconcile.** `getConsumedResources` and `getCreatedResources` enumerate the action. `Resource.decode`, `commitment` and `nullifier` produce real tags. A commitment identifies a created resource. A nullifier marks consumption. They do not identify an agent in the public display. `getOwnedCreatedResources` matches persistent outputs to each agent's encryption public key in the local witness. This is a membership check over local data. No indexer is queried. A mismatch between the unspent notes and the ledger cancels the update.
5. **Receipt.** `aesEncrypt` encrypts a completion message under the worker's storage key. Only the corresponding worker view calls `aesDecrypt`. The task and amount are also ordinary accounting fields visible to the boss. Receipt encryption does not conceal those fields from their creator.
6. **Withdraw.** An EvmAddress receiver spends that worker's note through the same resolver and signing path. Withdrawing 10 from 30 creates one ephemeral unwrap and 20 in private change. Withdrawing the full balance leaves no change. The public pool falls by 10 in the first example. Internal payouts never change that total.

The local chain descriptor uses BSC ID 56, placeholder addresses, zero fees, zero token decimals and no RPC URL. Amounts must be positive integers up to one million. Each round has one deposit and one batch, followed by withdrawals. Reset discards the state and rotates identities. The app never persists keys, requests wallet access or sends analytics.

## Who sees what in the interface

| View | Public edges and tags | Private payments | Receipt plaintext | Parameter inspection |
| --- | --- | --- | --- | --- |
| Boss Agent | Yes | Own batch and change | No | Deposit and payout |
| Research | Yes | Own income and balance | Own only | Own withdrawals |
| Summary | Yes | Own income and balance | Own only | Own withdrawals |
| Translation | Yes | Own income and balance | Own only | Own withdrawals |
| External Observer | Yes | None | None | None |
| Auditor | Omitted from this view | Only released totals or selected entries | None | None |

The auditor projection starts empty. The boss can release count and total together or release individual tasks and amounts. Unchecking an item removes it from the interface. It cannot revoke knowledge already acquired. A single payment total may identify that payment. This is a display policy, without cryptographic disclosure proofs.

## Threat model and limits

- A passive observer can compare deposit and withdrawal addresses, values and timing. The public pool total and number of tags provide further clues. Unique amounts, quick exits and small pools can weaken privacy. The example public feed is illustrative and has no chain connection.
- The six views share a JavaScript context. A person using developer tools, injected code, a malicious browser extension or anyone switching roles could inspect information outside one view. Do not enter real payroll, secrets or personal data. Reset drops application references and cannot promise memory erasure.
- Real proving and transaction services may see the witness data supplied to them, including amounts and counterparties. That trust boundary differs from what an on-chain observer sees. Authority signing keys stay with the client. This demo generates no proofs and sends no witness.
- **Live Mode** is explanatory. A future integration would need authorized Heliax backend, indexer and Envio access, verified chain configuration, wallet authorization, synchronized notes, proof handling and settlement checks. Raw SDK Parameters include secret nullifier material. Inspection and download omit it, leaving a non-submittable JSON copy with decimal strings for bigints. Even that copy can expose payment information. Keep it private.

## Primary references

- [AnomaPay introduction](https://docs.anoma.net/anoma-pay-introduction) describes the shielded pool and public balance.
- [Privacy guarantees](https://docs.anoma.net/anoma-pay-privacy-guarantees) distinguishes internal transfers from visible boundaries.
- [Security, compliance and trust model](https://docs.anoma.net/anoma-pay-trust-model) explains proving-service visibility.
- [Architecture overview](https://docs.anoma.net/anoma-pay-architecture) describes how the live transaction and proving services interact.
- [SDK 2.0.1](https://www.npmjs.com/package/@anomaorg/anoma-app-sdk/v/2.0.1) is the implementation reference for this build.
