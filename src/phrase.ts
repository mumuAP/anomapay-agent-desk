import type { Contact } from "./Contacts";
import { createIntent } from "./intents";
export function phrase(text: string, contacts: Contact[]) {
  const line = text.trim();
  const m =
    /^pay\s+(.+?)\s+(\d+(?:\.\d{1,18})?)(?:\s+USDT)?\s+for\s+(.+)$/i.exec(line) ??
    /^(?:给|付给|支付给|转给)\s*(.+?)\s*(?:支付\s*|转账\s*)?(\d+(?:\.\d{1,18})?)\s*(?:USDT|元)?\s*[,，]?\s*(?:用于|用途[：:]?|作为|购买)\s*(.+)$/i.exec(
      line,
    );
  if (!m) throw Error("Unrecognized format");
  const selected = contacts.filter(
    (c) => c.name.toLowerCase() === m[1].trim().toLowerCase(),
  );
  if (selected.length !== 1) throw Error("Unknown or ambiguous contact");
  return createIntent(selected[0].address, m[2], m[3].trim());
}
