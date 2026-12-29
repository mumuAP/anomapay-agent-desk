import {
  formatBalance,
  type SupportedChainConfig,
  type TokenRegistry,
} from "@anomaorg/anoma-app-sdk";
import snapshot from "./bsc.json" with { type: "json" };
export { snapshot };
export const unhex = (s: string) =>
  Uint8Array.from(s.replace(/^0x/, "").match(/../g)!, (b) => parseInt(b, 16));
export const hex = (v: Uint8Array) =>
  Array.from(v, (n) => n.toString(16).padStart(2, "0")).join("");
const address = (s: string): `0x${string}` => {
  if (!/^0x[0-9a-f]{40}$/i.test(s)) throw Error("Invalid BSC address");
  return s as `0x${string}`;
};
function map(c: typeof snapshot.chain): SupportedChainConfig {
  const t = c.tokens.find((t) => t.symbol === "USDT" && t.decimals === 18);
  if (!t || c.chainId !== 56 || c.chain !== "bsc")
    throw Error("Missing BSC configuration");
  const asset: TokenRegistry = {
    address: address(t.address),
    name: t.name,
    symbol: t.symbol,
    decimals: t.decimals,
    network: c.chain,
    feeEnabled: t.feeEnabled,
  };
  return {
    network: c.chain,
    chainId: c.chainId,
    enabled: c.enabled,
    testnet: c.testnet,
    protocolAdapterAddress: address(c.protocolAdapterAddress),
    transferLogicVerifyingKey: c.transferLogicVerifyingKey,
    forwarderAddress: address(c.forwarderAddress),
    genericCallForwarderAddress: address(c.genericCallForwarderAddress),
    genericCallLogicVerifyingKey: c.genericCallLogicVerifyingKey,
    percentageFee: c.percentageFee,
    baseFee: 0,
    resourceFee: 0,
    tokens: [asset],
    feePublicKeys: {
      authorityPublicKey: unhex(c.feeAuthorityPk),
      encryptionPublicKey: unhex(c.feeEncryptionPk),
      discoveryPublicKey: unhex(c.feeDiscoveryPk),
      nullifierKeyCommitment: unhex(c.feeNullifierKeyCommitment),
    },
  };
}
export const config = map(snapshot.chain);
export const token = config.tokens[0];
export const units = (whole: bigint | number) =>
  BigInt(whole) * 10n ** BigInt(token.decimals);
export const display = (amount: bigint) =>
  formatBalance(amount, token.decimals, 0);
export async function refreshConfig() {
  const r = await fetch(snapshot.source, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error();
  const live = map(
    (await r.json()).configurations.find(
      (c: { chain: string }) => c.chain === "bsc",
    ),
  );
  if (JSON.stringify(live) !== JSON.stringify(config))
    return "Public settings changed. Keeping the pinned snapshot to protect existing notes.";
  return (
    "Public configuration checked · " + new Date().toISOString().slice(0, 10)
  );
}
