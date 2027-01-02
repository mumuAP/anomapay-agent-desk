import "./wasm-loader.mjs";
import { beforeAll, expect, it } from "vitest";
import { initialize, identities } from "../src/arm";
import { parseIntent, createIntent, review, logEvent } from "../src/intents";
import { defaultsFor } from "../src/guardrails";
beforeAll(initialize);
function example() {
  const team = identities(),
    policy = defaultsFor(team),
    w = team.Research;
  const r = createIntent(w.address, "25", "Brief", undefined, w.keys);
  return { team, policy, r };
}
it("verifies signed requests and rejects tampering, invalid amounts and replay", () => {
  const { r, policy } = example();
  expect(parseIntent(r)).toBe(r);
  for (const patch of [
    { purpose: "New" },
    { id: crypto.randomUUID() },
    { amount: "3.5.1" },
    { token: "invalid" },
    { signature: "00" },
    { extra: "test" },
  ])
    expect(() => parseIntent({ ...r, ...patch })).toThrow();
  expect(review(r, [logEvent(r, "approved", "test")], policy).eligible).toBe(
    false,
  );
});
it("checks expiry, recipient allowance, and split attempts", () => {
  const { r, policy } = example();
  const pending = logEvent(
    createIntent(r.recipient, "12", "Test"),
    "pending",
    "review",
  );
  expect(review(r, [pending], policy).split).toBe(true);
  expect(review(r, [], policy, Date.parse(r.expires)).eligible).toBe(false);
  expect(review(r, [], { ...policy, until: Date.now() - 5 }).eligible).toBe(
    false,
  );
  expect(
    review(r, [pending], { ...policy, caps: { [r.recipient]: 32 } }).eligible,
  ).toBe(false);
  expect(review(r, [], policy).requiresHuman).toBe(true);
});
it("keeps private material out of request and decision exports", () => {
  const { r, team } = example();
  const data = JSON.stringify([r, logEvent(r, "approved", "manual")]);
  for (const { keys: k } of Object.values(team))
    for (const part of [
      k.authorityKeyPair.privateKey,
      k.nullifierKeyPair.nk,
      k.encryptionKeyPair.privateKey,
      k.discoveryKeyPair.privateKey,
      k.storageKey,
    ])
      for (const encoding of ["base64", "hex"] as const)
        expect(data.includes(Buffer.from(part).toString(encoding))).toBe(false);
});
