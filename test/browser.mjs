import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const online = process.argv[2];
const server = online
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4188, strictPort: true },
    });
const base = online || "http://127.0.0.1:4188/";
const browser = await chromium.launch({
  channel:
    process.env.BROWSER_CHANNEL ||
    (existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe")
      ? "chrome"
      : undefined),
});
const issues = [],
  wasm = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1080 },
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => issues.push("Exception: " + e.name));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      issues.push(
        m.type() +
          ": " +
          m
            .text()
            .slice(0, 100)
            .replace(/[A-Za-z0-9+/]{32,}/g, "…"),
      );
  });
  page.on("requestfailed", (r) =>
    issues.push("Failed: " + new URL(r.url()).pathname),
  );
  page.on("response", (r) => {
    if (r.url().includes(".wasm")) wasm.push(r.status());
    if (r.status() >= 400)
      issues.push(r.status() + " " + new URL(r.url()).pathname);
  });
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const click = async (name) => btn(name).click();
  const has = async (text) =>
    page.getByText(text, { exact: true }).first().waitFor();
  const shot = async (name) =>
    page.screenshot({
      path: "screenshots/" + (online ? "pages" : "local") + "-" + name + ".png",
      fullPage: true,
    });
  const visit = async (suffix) => {
    const response = await page.goto(base + suffix, {
      waitUntil: "networkidle",
      timeout: 60000,
    });
    console.log("HTTP", response.status(), suffix, "WASM", wasm);
    assert.equal(response.status(), 200);
    if (!suffix.includes("auto")) await btn("Shield funds").waitFor();
    await page.evaluate(() => document.fonts.ready);
  };

  const visible = async (text) =>
    (await page.locator("body").innerText()).includes(text);
  const live = () => page.getByRole("switch", { name: "Live Mode" }).click();
  const fits = async () =>
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
  await visit("");
  await fits();
  await shot("desk");
  await click("Real vs simulated");
  await has("Real · in this tab");
  await click("Close");
  await page.locator(".directory").click();
  await has("Valid Pay Address");
  const field = page.getByLabel("Pay Address", { exact: true });
  const prior = await field.inputValue();
  assert.equal(prior.length, 184);
  await click("Regenerate Boss Agent");
  await btn("Check").first().click();
  assert.notEqual(await field.inputValue(), prior);
  await click("Tamper one character");
  await has("Invalid Pay Address");
  await field.fill(prior);
  await has("Valid Pay Address");
  await click("Generate from seed");
  assert.ok(await visible("Addresses match"));
  await click("Close");
  await click("Shield funds");
  await has("Permit2 placeholder only");
  await page.getByLabel("Research amount").fill("120");
  await click("Pay privately");
  await has("Insufficient shielded balance.");
  await page.getByLabel("Research amount").fill("30");
  await page.getByLabel("Research task").fill("Topic scan");
  await click("Pay privately");
  await has("Signed");
  assert.ok(await visible("40 demo USDT"));
  await live();
  await has("Submission unavailable");
  const pending = page.waitForEvent("download");
  await page
    .getByText("Download Parameters JSON", { exact: true })
    .last()
    .click();
  const file = await pending;
  const stream = await file.createReadStream();
  let payload = "";
  for await (const chunk of stream) payload += chunk.toString();
  assert.ok(
    !/"(privateKey|nullifierKey|storageKey|seed|nk|keyring)"/i.test(payload),
  );
  assert.equal(JSON.parse(payload).resources.length, 5);
  await file.delete();
  await click("Close");
  await click("Auditor");
  await has("No individual payments shared.");
  assert.ok(!(await visible("Topic scan")));
  await click("Boss Agent");
  await page.getByLabel("Total and count").check();
  await page.getByLabel(/Research · Topic scan/).check();
  await click("Auditor");
  assert.ok(
    (await visible("3 payments · 60 demo USDT")) &&
      (await visible("Topic scan")),
  );
  assert.ok(!(await visible("Executive summary")));
  await click("Boss Agent");
  await page.getByLabel(/Research · Topic scan/).uncheck();
  await click("Auditor");
  assert.ok(!(await visible("Topic scan")));
  for (const name of ["Translation", "Summary", "Research"]) {
    await click(name);
    await click("Decrypt receipt");
    await page.getByText(/Completed:/).waitFor();
    assert.ok(await visible("credited to " + name));
    if (name !== "Research") assert.ok(!(await visible("Topic scan")));
    await click("Hide receipt");
  }
  await click("Withdraw funds");
  await has("Includes one ephemeral unwrap resource.");
  assert.ok(await visible("90 demo USDT"));
  await click("External Observer");
  await has("Public activity");
  assert.ok(
    !(await visible("Topic scan")) &&
      !(await visible("30 demo USDT")) &&
      !(await visible("Signed")),
  );
  await live();
  await has("No compilations for this role yet.");
  await click("Close");
  await shot("observer");
  await click("Reset");
  await has("Shield funds");
  await page.setViewportSize({ width: 390, height: 844 });
  await visit("?demo=step");
  await fits();
  await shot("mobile");
  await click("Shield funds");
  await fits();
  await page.getByLabel("Translation", { exact: true }).uncheck();
  await click("Pay privately");
  await has("Signed");
  await fits();
  await click("Withdraw as Research");
  await page.getByLabel("Amount", { exact: true }).fill("30");
  await click("Withdraw funds");
  await has("Includes one ephemeral unwrap resource.");
  await fits();
  console.log(
    "Manual desktop, mobile, step mode, access controls and redacted download passed.",
  );
  await page.setViewportSize({ width: 1440, height: 1080 });
  await visit("?demo=auto");
  await page
    .getByText("Demo complete", { exact: true })
    .waitFor({ timeout: 50000 });
  assert.ok(
    (await visible("90 demo USDT")) && (await visible("Public activity")),
  );
  console.log("Autoplay completed.");
  assert.ok(wasm.length && wasm.every((code) => code === 200));
  console.log("Console / exception / network issues:", issues);
  assert.equal(issues.length, 0);
} catch (e) {
  console.error("Browser issues:", issues);
  throw e;
} finally {
  await browser.close();
  server?.httpServer.close();
}
