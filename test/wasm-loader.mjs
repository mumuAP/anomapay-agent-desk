import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input?.url;
  if (url?.startsWith("file:") && url.endsWith(".wasm")) {
    return new Response(await readFile(fileURLToPath(url)), {
      headers: { "content-type": "application/wasm" },
    });
  }
  return realFetch(input, init);
};
