import { isValidPayAddress } from "@anomaorg/anoma-app-sdk";
import { parseAmount, type Amount } from "./amount";
import { bs58decode, bs58encode } from "./base58";

export const OFFICIAL_APP = "https://anomapay.app";
export const MANUAL_STATUS = "waiting for manual payment";

export type ManualPayment = {
  worker: string;
  address: string;
  amount: Amount | number;
  asset?: string;
};

export type ManualPaymentRow = {
  worker: string;
  address: string;
  fingerprint: string;
  amount: Amount;
  asset: string;
  status: typeof MANUAL_STATUS;
  officialPayUrl: string | null;
  officialSendUrl: string | null;
};

export async function addressFingerprint(address: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(address),
  );
  const hex = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return hex.slice(0, 16).replace(/(.{4})/g, "$1-").slice(0, 19);
}

/** Official request-link payload used by anomapay.app as of 2027-01-02. */
export function officialPayData(address: string, amount: Amount, token = "bsc:usdt") {
  if (!isValidPayAddress(address)) throw Error("Invalid Pay Address");
  const raw = bs58decode(address);
  if (raw.length !== 135) throw Error("Invalid Pay Address");
  const tail = new TextEncoder().encode(token + "|" + amount);
  const payload = new Uint8Array(raw.length + tail.length);
  payload.set(raw);
  payload.set(tail, raw.length);
  return bs58encode(payload);
}

export function officialPayUrl(address: string, amount: Amount) {
  return OFFICIAL_APP + "/personal/pay/" + officialPayData(address, amount);
}

export function officialSendUrl(address: string) {
  return (
    OFFICIAL_APP +
    "/personal/send?address=" +
    encodeURIComponent(address) +
    "&token=" +
    encodeURIComponent("bsc:usdt")
  );
}

export async function manualPaymentList(
  payments: ManualPayment[],
): Promise<{
  settlement: "local-simulation";
  replacesSettlement: false;
  officialPrefill: true;
  note: string;
  payments: ManualPaymentRow[];
}> {
  const rows: ManualPaymentRow[] = [];
  for (const payment of payments) {
    const amount = parseAmount(payment.amount);
    const valid = isValidPayAddress(payment.address);
    rows.push({
      worker: payment.worker,
      address: payment.address,
      fingerprint: await addressFingerprint(payment.address),
      amount,
      asset: payment.asset ?? "USDT",
      status: MANUAL_STATUS,
      officialPayUrl: valid ? officialPayUrl(payment.address, amount) : null,
      officialSendUrl: valid ? officialSendUrl(payment.address) : null,
    });
  }
  return {
    settlement: "local-simulation",
    replacesSettlement: false,
    officialPrefill: true,
    note:
      "Copy each row into the official AnomaPay app, or open the prefilled pay link. Confirm the fingerprint independently. This list does not settle funds. Demo Pay Addresses in this desk are local identities, not funded AnomaPay accounts. Sign in to AnomaPay first if the app asks.",
    payments: rows,
  };
}
