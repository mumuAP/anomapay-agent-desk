import { units } from "../src/config";
import "./wasm-loader.mjs";
import { beforeAll, it, expect } from "vitest";
import * as sdk from "@anomaorg/anoma-app-sdk";
import { initialize, identities, compile, type Result } from "../src/arm";
import {
  agents,
  workers,
  balances,
  privateView,
  publicView,
  initialGrant,
  type Entry,
} from "../src/ledger";
import { cmpAmount, sumAmounts } from "../src/amount";
beforeAll(initialize);
const pay = sdk.getPayAddressFromKeyring;
it("initializes WASM and decodes all four public fields", () => {
  const ring = sdk.createUserKeyring();
  const a = pay(ring);
  expect(a.length).toBe(184);
  expect(sdk.isValidPayAddress(a)).toBe(true);
  expect(sdk.decodePayAddress(a)).toEqual(sdk.extractUserPublicKeys(ring));
  expect(sdk.encodePayAddress(sdk.decodePayAddress(a))).toBe(a);
});
it("rejects damaged addresses", () => {
  const a = pay(sdk.createUserKeyring());
  for (const bad of [
    "",
    a.slice(1),
    a.slice(0, -1) + (a.endsWith("1") ? "2" : "1"),
    " " + a,
    a + " ",
  ]) {
    expect(sdk.isValidPayAddress(bad)).toBe(false);
    expect(() => sdk.decodePayAddress(bad)).toThrow();
  }
});
it("derives repeatable identities with salt separation", () => {
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const derive = (salt: string) =>
    pay(sdk.createUserKeyringFromIkm(seed, salt));
  expect(pay(sdk.createUserKeyring(seed))).toBe(
    pay(sdk.createUserKeyring(seed)),
  );
  expect(derive("agent")).toBe(derive("agent"));
  expect(derive("worker")).not.toBe(derive("agent"));
});
it("round trips the keyring in memory only", () => {
  const ring = sdk.createUserKeyring();
  expect(pay(sdk.fromUserKeyringJson(sdk.toUserKeyringJson(ring)))).toBe(
    pay(ring),
  );
});
it("authenticates AES receipts", async () => {
  const a = sdk.createUserKeyring(),
    b = sdk.createUserKeyring();
  const msg = await sdk.aesEncrypt(a.storageKey, "Done");
  expect(await sdk.aesDecrypt(a.storageKey, msg)).toBe("Done");
  await expect(sdk.aesDecrypt(b.storageKey, msg)).rejects.toThrow();
});
const jobs = workers.map((worker, i) => ({
  worker,
  amount: 30 - i * 10,
  task: "Task " + i,
}));
it("mints, spends the minted note, recognizes outputs, signs and unwraps with change", async () => {
  const team = identities();
  const results: Result[] = [];
  const mint = await compile(team, results, { kind: "Shield", amount: 100 });
  results.push(mint);
  expect(mint.entry.commitments).toHaveLength(1);
  expect(mint.signed).toBe(false);
  const batch = await compile(team, results, { kind: "Payout", jobs });
  results.push(batch);
  expect(batch.signed).toBe(true);
  expect(batch.entry.commitments).toHaveLength(4);
  expect(batch.entry.nullifiers).toHaveLength(1);
  for (const [i, a] of agents.entries()) {
    expect(batch.notes[a].map((n) => n.quantity)).toEqual([units(40 - i * 10)]);
    if (batch.entry.kind === "Payout" && i > 0) {
      const receipt = batch.entry.payments[i - 1].encrypted;
      expect(await sdk.aesDecrypt(team[a].keys.storageKey, receipt)).toContain(
        "Task " + (i - 1),
      );
      await expect(
        sdk.aesDecrypt(team["Boss Agent"].keys.storageKey, receipt),
      ).rejects.toThrow();
    }
  }
  const withdrawal = await compile(team, results, {
    kind: "Withdraw",
    worker: "Research",
    amount: 10,
  });
  results.push(withdrawal);
  expect(withdrawal.signed && withdrawal.unwrap).toBe(true);
  expect(withdrawal.entry.commitments).toHaveLength(2);
  expect(withdrawal.notes.Research[0].quantity).toBe(units(20));
  for (const r of results) {
    expect(
      /"(nullifierKey|nk|seed|storageKey|privateKey|keyring)"/i.test(r.json),
    ).toBe(false);
    for (const { keys: k } of Object.values(team))
      for (const bytes of [
        k.storageKey,
        k.nullifierKeyPair.nk,
        k.authorityKeyPair.privateKey,
        k.encryptionKeyPair.privateKey,
        k.discoveryKeyPair.privateKey,
      ]) {
        for (const enc of ["base64", "hex"] as const)
          expect(r.json.includes(Buffer.from(bytes).toString(enc))).toBe(false);
      }
  }
});
it("blocks overspending, invalid recipients and empty batches", async () => {
  const team = identities();
  const r = await compile(team, [], { kind: "Shield", amount: 100 });
  await expect(
    compile(team, [r], { kind: "Payout", jobs: [] }),
  ).rejects.toThrow(/Select/);
  await expect(
    compile(team, [r], { kind: "Payout", jobs: [{ ...jobs[0], amount: 101 }] }),
  ).rejects.toThrow(/Insufficient/);
  team.Research.address = "";
  await expect(compile(team, [r], { kind: "Payout", jobs })).rejects.toThrow(
    /Invalid/,
  );
});
it("conserves value and limits each view after every move in 150 shuffled rounds", () => {
  let seed = 514;
  const random = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % n;
  };
  const signal = { time: "now", commitments: ["tag"], nullifiers: ["spent"] };
  for (let n = 0; n < 150; n++) {
    const entries: Entry[] = [];
    let pool = 0;
    const pending: Entry[] = [];
    const deposit = 500 + random(500);
    const pays = workers.map((worker, i) => ({
      worker,
      task: "job" + i,
      amount: 1 + 50 * i + random(49),
      encrypted: "cipher" + i,
    }));
    for (const p of pays)
      pending.push({ ...signal, kind: "Payout", payments: [p] });
    while (pending.length || !entries.length) {
      const event: Entry = entries.length
        ? pending.splice(random(pending.length), 1)[0]
        : { ...signal, kind: "Shield", amount: deposit, address: "in" };
      entries.push(event);
      if (event.kind === "Payout") {
        const p = event.payments[0];
        pending.push({
          ...signal,
          kind: "Withdraw",
          worker: p.worker as import("../src/ledger").Worker,
          amount: 1 + random(Number(p.amount)),
          address: "out",
        });
      } else
        pool +=
          event.kind === "Shield" ? Number(event.amount) : -Number(event.amount);
      const funds = Object.values(balances(entries));
      expect(funds.every((n) => cmpAmount(n, "0") >= 0)).toBe(true);
      expect(sumAmounts(funds)).toBe(String(pool));
      const pub = publicView(entries);
      expect(pub.pool).toBe(String(pool));
      const all = entries.flatMap((e) =>
        e.kind === "Payout" ? e.payments : [],
      );
      expect(pub.history.filter((e) => e.kind === "Shielded activity")).toEqual(
        all.map(() => ({ ...signal, kind: "Shielded activity" })),
      );
      for (const worker of workers)
        expect(privateView(entries, worker, initialGrant)).toEqual({
          type: "worker",
          balance: balances(entries)[worker],
          items: all
            .filter((p) => p.worker === worker)
            .map((p) => ({ ...p, amount: String(p.amount) })),
        });
      expect(privateView(entries, "Auditor", initialGrant)).toEqual({
        type: "audit",
        totals: null,
        items: [],
      });
      expect(
        privateView(entries, "Auditor", { totals: true, items: [0] }),
      ).toEqual({
        type: "audit",
        totals: {
          count: all.length,
          total: sumAmounts(all.map((p) => p.amount)),
        },
        items: all
          .slice(0, 1)
          .map(({ worker, amount, task }) => ({
            worker,
            amount: String(amount),
            task,
          })),
      });
    }
  }
});
