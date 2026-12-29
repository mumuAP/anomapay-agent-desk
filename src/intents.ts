import * as sdk from "@anomaorg/anoma-app-sdk";
import { envelope, signBody, authentic } from "./note";
import { token } from "./config";
import { type Policy } from "./guardrails";
export type Intent = {
  version: 1;
  id: string;
  recipient: string;
  token: string;
  amount: string;
  purpose: string;
  expires: string;
  signature?: string;
} & typeof envelope;
export type Event = {
  id: string;
  recipient: string;
  amount: string;
  time: number;
  state: "pending" | "approved" | "rejected" | "blocked";
  reason: string;
};
const domain = "AgentDesk.Request.v1";
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export function parseIntent(input: unknown): Intent {
  if (!input || typeof input !== "object") throw Error("Invalid request");
  const r = input as Intent;
  if (
    Object.keys(r).some(
      (k) =>
        ![
          "version",
          "id",
          "recipient",
          "token",
          "amount",
          "purpose",
          "expires",
          "signature",
          "txHash",
          "settlement",
        ].includes(k),
    ) ||
    r.version !== 1 ||
    r.settlement !== envelope.settlement ||
    r.txHash !== null ||
    typeof r.id !== "string" ||
    !uuid.test(r.id) ||
    typeof r.recipient !== "string" ||
    !sdk.isValidPayAddress(r.recipient) ||
    r.token !== token.address ||
    typeof r.amount !== "string" ||
    !/^[1-9]\d{0,6}$/.test(r.amount) ||
    BigInt(r.amount) > 1000000n ||
    typeof r.purpose !== "string" ||
    !r.purpose.trim() ||
    r.purpose.length > 64 ||
    /[\u0000-\u001f]/.test(r.purpose) ||
    typeof r.expires !== "string" ||
    !Number.isFinite(Date.parse(r.expires)) ||
    new Date(r.expires).toISOString() !== r.expires
  )
    throw Error("Invalid request fields");
  const { signature, ...body } = r;
  if (
    signature !== undefined &&
    !authentic(body, r.recipient, domain, signature)
  )
    throw Error("Invalid recipient signature");
  return r;
}
export function createIntent(
  recipient: string,
  amount: string,
  purpose: string,
  expires = new Date(Date.now() + 900000).toISOString(),
  keys?: sdk.UserKeyring,
): Intent {
  const body: Intent = {
    ...envelope,
    version: 1,
    id: crypto.randomUUID(),
    recipient,
    token: token.address,
    amount,
    purpose,
    expires,
  };
  return parseIntent(
    keys ? { ...body, signature: signBody(body, keys, domain) } : body,
  );
}
export type Rules = Pick<
  Policy,
  "paused" | "daily" | "threshold" | "cap" | "until" | "caps"
>;
export function review(
  r: Intent,
  events: Event[],
  policy: Rules,
  now = Date.now(),
  approving = false,
) {
  parseIntent(r);
  const past = events.filter(
    (e) => e.state === "approved" || (e.state === "pending" && e.id !== r.id),
  );
  const today = past.filter(
    (e) =>
      new Date(e.time).toISOString().slice(0, 10) ===
      new Date(now).toISOString().slice(0, 10),
  );
  const total = (rows: Event[]) =>
    rows.reduce((n, e) => n + BigInt(e.amount), BigInt(r.amount));
  const recent = past.filter(
    (e) => e.recipient === r.recipient && e.time > now - 60000,
  );
  const split = recent.length > 0 && total(recent) > BigInt(policy.threshold);
  const checks = {
    unique: !events.some(
      (e) => e.id === r.id && (!approving || e.state !== "pending"),
    ),
    unexpired: Date.parse(r.expires) > now,
    authorized: !policy.paused && (!policy.until || policy.until > now),
    single: BigInt(r.amount) <= BigInt(policy.cap),
    daily: total(today) <= BigInt(policy.daily),
    recipient:
      total(today.filter((e) => e.recipient === r.recipient)) <=
      BigInt(policy.caps?.[r.recipient] ?? policy.daily),
  };
  return {
    ...envelope,
    checks,
    split,
    eligible: Object.values(checks).every(Boolean),
    requiresHuman: true,
  };
}
export const logEvent = (
  r: Intent,
  state: Event["state"],
  reason: string,
): Event => ({
  id: r.id,
  recipient: r.recipient,
  amount: r.amount,
  state,
  reason,
  time: Date.now(),
});
