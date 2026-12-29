import "./wasm-loader.mjs";
import { beforeAll, it, expect } from "vitest";
import { aesDecrypt, aesEncrypt } from "@anomaorg/anoma-app-sdk";
import { identities, initialize, compile } from "../src/arm";
import { agents, type Job } from "../src/ledger";
import { backup, restore } from "../src/backup";
import {
  issueKey,
  totalReceipt,
  minimumReceipt,
  tamper,
  verifyReceipt,
} from "../src/receipts";

beforeAll(initialize);
const job: Job = { task: "Sensitive task", amount: 30, worker: "Research" };
const items: Job[] = [
  job,
  { ...job, worker: "Summary", amount: 20 },
  { ...job, worker: "Translation", amount: 10 },
];
it("signs only the aggregate and verifies without a keyring", async () => {
  const key = await issueKey();
  const text = await totalReceipt(key, items);
  const verified = await verifyReceipt(text);
  expect(verified?.claim).toEqual({ kind: "total", count: 3, total: 60 });
  expect(verified?.issuer).toBe(key.publicKey);
  expect(key.privateKey.extractable).toBe(false);
  expect(text).not.toMatch(
    /Research|Summary|Translation|Sensitive|task|worker|address|amount|privateKey/i,
  );
});
it("signs a true minimum only, with no totals or exact payment", async () => {
  const key = await issueKey();
  const text = await minimumReceipt(key, items[1]);
  expect((await verifyReceipt(text))?.claim).toEqual({
    kind: "minimum",
    minimum: 20,
  });
  expect(text).not.toMatch(/total|amount|worker|count|task|address/i);
  await expect(minimumReceipt(key, items[2])).rejects.toThrow(/Below/);
  await expect(totalReceipt(key, [])).rejects.toThrow();
});
it("rejects changes to every signed field, appended data, duplicate fields and malformed input", async () => {
  const text = await totalReceipt(await issueKey(), items);
  const data = JSON.parse(text);
  expect([...text].filter((c, i) => c !== tamper(text)[i])).toHaveLength(1);
  for (const modified of [
    tamper(text),
    text + " ",
    text.slice(0, -2),
    "{}",
    text.replace("60", "61"),
    text.replace('"count": 3', '"count": 2'),
    text.replace('"total": 60', '"total": 61, "total": 60'),
    ...Object.keys(data).map((k) =>
      JSON.stringify({ ...data, [k]: null }, null, 2),
    ),
    JSON.stringify({ ...data, extra: true }, null, 2),
    text.replace(data.issuer, (await issueKey()).publicKey),
  ]) {
    expect(await verifyReceipt(modified)).toBeNull();
  }
});
it("backs up all identities with fresh encryption, restores their keys and signs a spend", async () => {
  const team = identities();
  const pass = crypto.randomUUID();
  const data = await backup(team, pass);
  expect(data === (await backup(team, pass))).toBe(false);
  expect(Object.keys(JSON.parse(data))).toEqual([
    "format",
    "iterations",
    "salt",
    "iv",
    "ciphertext",
  ]);
  const recovered = await restore(data, pass);
  for (const a of agents) {
    const k = team[a].keys;
    for (const s of [
      k.nullifierKeyPair.nk,
      k.storageKey,
      k.encryptionKeyPair.privateKey,
      k.discoveryKeyPair.privateKey,
      k.authorityKeyPair.privateKey,
    ]) {
      for (const format of ["hex", "base64"] as const)
        expect(data.includes(Buffer.from(s).toString(format))).toBe(false);
    }
    expect(recovered[a].address === team[a].address).toBe(true);
    expect(
      await aesDecrypt(
        recovered[a].keys.storageKey,
        await aesEncrypt(k.storageKey, "Test"),
      ),
    ).toBe("Test");
  }
  const mint = await compile(team, [], { kind: "Shield", amount: 100 });
  const spend = await compile(recovered, [mint], {
    kind: "Payout",
    jobs: items,
  });
  expect(spend.signed).toBe(true);
}, 15000);
it("rejects wrong passphrases and broken or unsupported backups", async () => {
  const pass = crypto.randomUUID();
  const team = identities();
  await expect(backup(team, "")).rejects.toThrow();
  const text = await backup(team, pass);
  const d = JSON.parse(text);
  const ct = d.ciphertext;
  const damaged = JSON.stringify(
    { ...d, ciphertext: (ct[0] === "A" ? "B" : "A") + ct.slice(1) },
    null,
    2,
  );
  await expect(restore(text, crypto.randomUUID())).rejects.toThrow(/damaged/);
  for (const bad of [
    damaged,
    text.slice(0, -1),
    text.replace("600000", "999999"),
    "{}",
    "x".repeat(5000),
  ])
    await expect(restore(bad, pass)).rejects.toThrow(/damaged/);
}, 15000);
