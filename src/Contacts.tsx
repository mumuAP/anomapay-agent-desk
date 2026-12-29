import { useState } from "react";
import { isValidPayAddress } from "@anomaorg/anoma-app-sdk";
import { agents, workers, type Agent, type Entry } from "./ledger";
import { Edges } from "./Edges";
import { wallet } from "./arm";
import type { Team, Request } from "./arm";
import { type Order, type Policy, assess } from "./guardrails";
import { short } from "./Panels";

export type Contact = { name: string; address: string };
export const starter = (team: Team) =>
  workers.map((name) => ({ name, address: team[name].address }));
export type DeskProps = {
  sender: Agent;
  team: Team;
  contacts: Contact[];
  policy: Policy;
  entries: Entry[];
  busy: boolean;
  run: (r: Request, approval?: Order[]) => Promise<boolean>;
};
export function Contacts({
  sender,
  team,
  contacts,
  update,
  entries,
  policy,
  busy,
  run,
}: DeskProps & { update: (list: Contact[]) => void }) {
  const [name, setName] = useState(""),
    [address, setAddress] = useState(""),
    [target, choose] = useState(""),
    [amount, setAmount] = useState(5),
    [message, say] = useState("");
  const [topup, fund] = useState(10);
  const boss = sender === "Boss Agent";
  const options = contacts.filter((c) => c.address !== team[sender].address);
  const selected = options.find((c) => c.address === target) ?? options[0];
  const batch: Order[] = selected
    ? [
        {
          worker: selected.name,
          address: selected.address,
          task: "Direct payment",
          amount,
        },
      ]
    : [];
  const d = assess(policy, batch, team, entries, new Date(), sender);
  function add() {
    const label = name.trim();
    const local = agents.find((a) => team[a].address === address);
    if (!isValidPayAddress(address) || address === team[sender].address)
      return say("Enter a valid recipient Pay Address.");
    if (
      !label ||
      /^[=+@-]/.test(label) ||
      contacts.some((c) => c.name === label || c.address === address) ||
      (local ? label !== local : agents.includes(label as Agent))
    )
      return say(
        "Choose a unique nickname. Local agents must keep their role name.",
      );
    update([...contacts, { name: label, address }]);
    choose(address);
    setName("");
    setAddress("");
    say("Contact added to the allowlist.");
  }
  return (
    <details className="card tools">
      <summary>
        {boss ? "Contacts & deposits" : "Forward earnings"} · {contacts.length}{" "}
        contacts
      </summary>
      {boss && (
        <>
          <p>
            Add a public Pay Address. Only the recipient can spend their note.
            This desk simulates the ledger and cannot deliver funds.
          </p>
          {contacts.map((c) => (
            <div className="line" key={c.address}>
              <b>{c.name}</b>
              <code>{short(c.address)}</code>
              <button
                disabled={busy}
                onClick={() => {
                  update(contacts.filter((k) => k !== c));
                  say("Contact removed.");
                }}
              >
                Remove {c.name}
              </button>
            </div>
          ))}
          <div className="toolrow">
            <input
              aria-label="Nickname"
              placeholder="Nickname"
              maxLength={36}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              aria-label="Contact address"
              placeholder="Pay Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <button disabled={busy} onClick={add}>
              Add contact
            </button>
          </div>
          {entries.length > 0 && (
            <Edges entries={entries} amount={topup} address={wallet(sender)} />
          )}
          {entries.length > 0 && (
            <div className="toolrow">
              <input
                type="number"
                min={1}
                aria-label="Additional deposit"
                value={topup || ""}
                onChange={(e) => fund(e.target.valueAsNumber)}
              />
              <button
                disabled={busy}
                onClick={async () =>
                  say(
                    (await run({ kind: "Shield", amount: topup }))
                      ? "Another note was added."
                      : "Deposit blocked.",
                  )
                }
              >
                Add deposit
              </button>
            </div>
          )}
        </>
      )}
      <h3>Send from {sender}</h3>
      <div className="toolrow">
        <select
          aria-label="Direct recipient"
          value={selected?.address ?? ""}
          onChange={(e) => choose(e.target.value)}
        >
          {options.map((c) => (
            <option key={c.address} value={c.address}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          aria-label="Direct amount"
          type="number"
          value={amount || ""}
          min={1}
          onChange={(e) => setAmount(e.target.valueAsNumber)}
        />
        <button
          disabled={busy || d.state === "blocked"}
          onClick={async () =>
            say(
              (await run({ kind: "Payout", jobs: batch, sender }, batch))
                ? "Payment simulated locally."
                : "Payment blocked.",
            )
          }
        >
          Approve direct payment
        </button>
      </div>
      <p>{d.reason} Direct sends always require a human click.</p>
      <b role="status">{message}</b>
    </details>
  );
}
