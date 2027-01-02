import "./wasm-loader.mjs";
import { beforeAll, expect, it } from "vitest";
import { initialize, identity } from "../src/arm";
import {
  addressFingerprint,
  manualPaymentList,
  officialPayData,
  officialPayUrl,
} from "../src/paylist";
import { bs58decode } from "../src/base58";

beforeAll(initialize);

it("builds a waiting-for-manual-payment list with fingerprint and official prefill", async () => {
  const address = identity().address;
  const list = await manualPaymentList([
    { worker: "Research", address, amount: "25.5", asset: "USDT" },
  ]);
  expect(list.settlement).toBe("local-simulation");
  expect(list.replacesSettlement).toBe(false);
  expect(list.officialPrefill).toBe(true);
  expect(list.payments).toHaveLength(1);
  expect(list.payments[0]).toMatchObject({
    worker: "Research",
    address,
    amount: "25.5",
    asset: "USDT",
    status: "waiting for manual payment",
  });
  expect(list.payments[0].fingerprint).toBe(await addressFingerprint(address));
  expect(list.payments[0].officialPayUrl).toBe(officialPayUrl(address, "25.5"));
  const data = officialPayData(address, "25.5");
  const raw = bs58decode(data);
  expect(raw.length).toBeGreaterThan(135);
  expect(new TextDecoder().decode(raw.slice(135))).toBe("bsc:usdt|25.5");
  expect(list.note).toMatch(/does not settle/);
});
