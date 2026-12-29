import {
  KeyPair,
  NullifierKeyPair,
  getPayAddressFromKeyring,
  isValidPayAddress,
} from "@anomaorg/anoma-app-sdk";
import { agents } from "./ledger";
import type { Team } from "./arm";

const format = "AgentDesk/team/v1";
const iterations = 600000;
const enc = new TextEncoder();
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
function decode(text: string, size: number) {
  if (typeof text !== "string") throw Error();
  const value = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  if (value.length !== size || b64(value) !== text) throw Error();
  return value;
}
async function keyFor(pass: string, salt: Uint8Array<ArrayBuffer>) {
  if (pass.length < 12 || pass.length > 256 || !pass.trim())
    throw Error("Use 12 to 256 characters.");
  const material = await crypto.subtle.importKey(
    "raw",
    enc.encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
const size = agents.length * 5 * 32;
const options = (iv: Uint8Array<ArrayBuffer>) => ({
  name: "AES-GCM",
  iv,
  additionalData: enc.encode(format),
  tagLength: 128,
});

// Encrypt a fixed-width binary record. Key material is never serialized to JSON.
export async function backup(team: Team, pass: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(pass, salt);
  const plain = new Uint8Array(size);
  try {
    let offset = 0;
    for (const agent of agents) {
      const k = team[agent].keys;
      for (const part of [
        k.authorityKeyPair.privateKey,
        k.discoveryKeyPair.privateKey,
        k.encryptionKeyPair.privateKey,
        k.nullifierKeyPair.nk,
        k.storageKey,
      ]) {
        if (part.length !== 32) throw Error("Unsupported SDK format");
        plain.set(part, offset);
        offset += 32;
      }
    }
    const encrypted = await crypto.subtle.encrypt(options(iv), key, plain);
    return JSON.stringify(
      {
        format,
        iterations,
        salt: b64(salt),
        iv: b64(iv),
        ciphertext: b64(new Uint8Array(encrypted)),
      },
      null,
      2,
    );
  } finally {
    plain.fill(0);
  }
}
export async function restore(text: string, pass: string): Promise<Team> {
  try {
    if (text.length > 4096) throw Error();
    const { salt, iv, ciphertext } = JSON.parse(text);
    if (
      text !==
      JSON.stringify({ format, iterations, salt, iv, ciphertext }, null, 2)
    )
      throw Error();
    const key = await keyFor(pass, decode(salt, 16));
    const plain = new Uint8Array(
      await crypto.subtle.decrypt(
        options(decode(iv, 12)),
        key,
        decode(ciphertext, size + 16),
      ),
    );
    try {
      let pos = 0;
      function next() {
        const part = plain.slice(pos, pos + 32);
        pos += 32;
        return part;
      }
      function pair() {
        const secret = next();
        return new KeyPair(secret, KeyPair.derivePublicKey(secret));
      }
      const team = {} as Team;
      for (const agent of agents) {
        const authorityKeyPair = pair(),
          discoveryKeyPair = pair(),
          encryptionKeyPair = pair(),
          nk = next();
        const keys = {
          authorityKeyPair,
          discoveryKeyPair,
          encryptionKeyPair,
          nullifierKeyPair: new NullifierKeyPair(
            nk,
            NullifierKeyPair.derivePublicKey(nk),
          ),
          storageKey: next(),
        };
        const address = getPayAddressFromKeyring(keys);
        if (!isValidPayAddress(address)) throw Error();
        team[agent] = { keys, address };
      }
      if (new Set(agents.map((a) => team[a].address)).size !== agents.length)
        throw Error();
      return team;
    } finally {
      plain.fill(0);
    }
  } catch {
    throw Error("Wrong passphrase or damaged backup. Identities unchanged.");
  }
}
