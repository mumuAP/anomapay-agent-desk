import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
mkdirSync(".local/checks", { recursive: true });
const online = process.argv[2];
const server = online
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 0 },
    });
const base = online || `http://127.0.0.1:${server.httpServer.address().port}/`;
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
      path:
        ".local/checks/" + (online ? "pages" : "local") + "-" + name + ".png",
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
  const download = async (name) => {
    const waiting = page.waitForEvent("download");
    await click(name);
    const file = await waiting;
    const stream = await file.createReadStream();
    let value = "";
    for await (const chunk of stream) value += chunk.toString();
    await file.delete();
    assert.ok(
      !/"(privateKey|nullifierKey|storageKey|seed|nk|keyring)"/i.test(value),
    );
    return value;
  };
  const input = (label) => page.getByLabel(label, { exact: true });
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
  await page
    .getByText("Keyring encrypted backup & restore", { exact: true })
    .click();
  const pass = crypto.randomUUID();
  await input("Backup passphrase").fill(pass);
  const data = await download("Export encrypted backup");
  assert.deepEqual(Object.keys(JSON.parse(data)), [
    "format",
    "iterations",
    "salt",
    "iv",
    "ciphertext",
  ]);
  await click("Regenerate Boss Agent");
  await btn("Check").first().click();
  assert.notEqual(await field.inputValue(), prior);
  await input("Encrypted backup file").setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(data),
  });
  await input("Backup passphrase").fill(crypto.randomUUID());
  await click("Restore and replace identities");
  await has("Wrong passphrase or damaged backup. Identities unchanged.");
  await input("Backup passphrase").fill(pass);
  await click("Restore and replace identities");
  await has("Four identities restored. Review the worker allowlist.");
  assert.equal((await field.inputValue()) === prior, true);
  await click("Tamper one character");
  await has("Invalid Pay Address");
  await field.fill(prior);
  await has("Valid Pay Address");
  await click("Generate from seed");
  assert.ok(await visible("Addresses match"));
  await click("Close");
  await click("Shield funds");
  await has("Permit2 placeholder only");
  await has("Unsigned ARM preview");
  await has("Standard Public ERC-20 Transfer");
  await has("AnomaPay ARM Shielded Transaction");
  await shot("guardrails");
  await click("Simulate blocked & pending");
  await has("Pending approval");
  assert.ok(
    (await visible("Per-payment cap exceeded.")) &&
      (await visible("is not on the Pay Address allowlist.")),
  );
  await input("Emergency pause").check();
  assert.ok(await btn("Approve").isDisabled());
  await input("Emergency pause").uncheck();
  await click("Reject");
  await has("Rejected. No funds moved.");
  await page.getByText(/Pay Address allowlist ·/).click();
  await input("Allow Research").uncheck();
  await click("Pay privately");
  await page.getByRole("alert").waitFor();
  assert.ok(await visible("Research is not on the Pay Address allowlist."));
  await input("Allow Research").check();
  await input("Research amount").fill("51");
  await click("Pay privately");
  await has("Per-payment cap exceeded.");
  await input("Research amount").fill("40");
  await click("Request approval");
  await input("Daily cumulative cap").fill("60");
  assert.ok(await btn("Approve").isDisabled());
  await input("Daily cumulative cap").fill("100");
  await click("Approve");
  await has("Signed");
  await click("New payout batch");
  await input("Daily cumulative cap").fill("75");
  await click("Pay privately");
  await has("Daily cumulative cap exceeded.");
  await input("Daily cumulative cap").fill("100");
  await click("Request approval");
  await click("Approve");
  await has("20 demo USDT");
  await has("Export total & count · 80 / 4");
  await click("Reset");
  await page.locator(".directory").click();
  await page
    .getByText("Keyring encrypted backup & restore", { exact: true })
    .click();
  await input("Encrypted backup file").setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(data),
  });
  await input("Backup passphrase").fill(pass);
  await click("Restore and replace identities");
  await has("Four identities restored. Review the worker allowlist.");
  await click("Close");
  await click("Shield funds");
  await page.getByText(/Pay Address allowlist ·/).click();
  for (const worker of ["Research", "Summary", "Translation"])
    await input("Allow " + worker).check();
  await has("Daily cumulative cap exceeded.");
  await input("Daily cumulative cap").fill("95");
  await input("Emergency pause").check();
  await page.reload({ waitUntil: "networkidle" });
  await click("Shield funds");
  assert.ok(await input("Emergency pause").isChecked());
  assert.equal(await input("Daily cumulative cap").inputValue(), "95");
  assert.ok(await visible("80 spent today"));
  assert.ok(await btn("Pay privately").isDisabled());
  await input("Emergency pause").uncheck();
  await has("Daily cumulative cap exceeded.");
  // This isolated browser profile also runs the remaining three rounds.
  await input("Daily cumulative cap").fill("400");
  console.log(
    "Reload retained 80 spent, the cap and pause. Over-budget payout blocked.",
  );
  await click("Reset");
  await click("Shield funds");
  await page.getByLabel("Research amount").fill("120");
  await click("Pay privately");
  await has("Insufficient shielded balance.");
  await page.getByLabel("Research amount").fill("30");
  await page.getByLabel("Research task").fill("Topic scan");
  await click("Pay privately");
  await has("Signed");
  assert.ok(await visible("40 demo USDT"));
  const receipt = await download("Export total & count · 60 / 3");
  assert.equal(JSON.parse(receipt).claim.total, 60);
  await click("Verify Receipt");
  await click("Load last export");
  await has("Valid signature");
  await has("Signed by this desk.");
  await click("Tamper 1 character");
  await has("Receipt mismatch. Invalid signature or modified JSON.");
  await input("Signed receipt JSON").fill(receipt);
  await has("Valid signature");
  await click("Close");
  await live();
  await click("Check live readiness");
  await has(
    "Live settlement blocked. Heliax backend URL, indexer URL and credentials are required.",
  );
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
  const minimum = await download("Export ≥ 20 · Research · #1");
  assert.deepEqual(JSON.parse(minimum).claim, { kind: "minimum", minimum: 20 });
  await click("Verify Receipt");
  await click("Load last export");
  await has("One payment ≥ 20 demo USDT");
  await click("Close");
  await click("Withdraw funds");
  await has("Includes one ephemeral unwrap resource.");
  assert.ok(await visible("90 demo USDT"));
  await click("External Observer");
  await has("Public activity");
  await click("Verify Receipt");
  assert.ok(await btn("Load last export").isDisabled());
  await click("Close");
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
  await click("Verify Receipt");
  await input("Signed receipt JSON").fill(receipt);
  await has("Valid signature");
  await has("External signer. Check the public key independently.");
  await fits();
  await click("Close");
  await fits();
  await shot("mobile");
  await click("Shield funds");
  await fits();
  await has("Unsigned ARM preview");
  await shot("mobile-policy");
  await click("Simulate blocked & pending");
  await fits();
  await click("Reject");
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
  await has("Unsigned ARM preview");
  await input("Emergency pause").check();
  await has("Emergency pause is on. All payouts are stopped.");
  assert.ok(await btn("Restart & play").isDisabled());
  await page.waitForTimeout(3100);
  assert.ok(!(await visible("Choose a worker to withdraw")));
  await input("Emergency pause").uncheck();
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
