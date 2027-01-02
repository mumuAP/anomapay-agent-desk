const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function bs58decode(value: string): Uint8Array {
  if (!value) throw Error("Empty base58");
  let n = 0n;
  for (const ch of value) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw Error("Invalid base58");
    n = n * 58n + BigInt(i);
  }
  const bytes: number[] = [];
  while (n > 0n) {
    bytes.push(Number(n % 256n));
    n /= 256n;
  }
  bytes.reverse();
  let pad = 0;
  for (const ch of value) {
    if (ch === "1") pad++;
    else break;
  }
  return Uint8Array.from([...Array(pad).fill(0), ...bytes]);
}

export function bs58encode(bytes: Uint8Array): string {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) + BigInt(b);
  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out;
    n /= 58n;
  }
  let pad = 0;
  for (const b of bytes) {
    if (b === 0) pad++;
    else break;
  }
  return "1".repeat(pad) + out;
}
