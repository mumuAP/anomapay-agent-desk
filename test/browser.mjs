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
  await has("waiting for manual payment");
  await has("Manual AnomaPay payments");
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
  await click("Export ≥ 20 · Research · #1");
  await has(
    "This is a local warning. It cannot revoke files that were already exported.",
  );
  const minimum = await download("Download after warning");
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
  await visit("");
  const expand = async (text) =>
    page.locator("summary").filter({ hasText: text }).first().click();
  await expand("Snapshot ·");
  const calls = [];
  await page.route("https://bsc-dataseed.bnbchain.org/**", (route) => {
    const { id, method } = route.request().postDataJSON();
    calls.push(method);
    return route.fulfill({
      json: { id, jsonrpc: "2.0", result: id === 1 ? "0x38" : "0x60" },
    });
  });
  await click("Check BSC contracts");
  await has(
    "BSC mainnet · Protocol adapter code present · Forwarder code present",
  );
  assert.equal(calls.join(","), "eth_chainId,eth_getCode,eth_getCode");
  await expand("Snapshot ·");
  await page.locator(".directory").click();
  const outside = await input("Pay Address").inputValue();
  await click("Close");
  await click("Reset");
  await click("Shield funds");
  await has("Unsigned ARM preview");
  await expand("Contacts & deposits");
  assert.equal(await input("Nickname").count(), 1);
  assert.equal(await input("Payment request").count(), 1);
  assert.equal(await input("Batch CSV").count(), 1);
  await input("Nickname").fill("Studio");
  await input("Contact address").fill(outside);
  await click("Add contact");
  await has("Contact added to the allowlist.");
  assert.ok(await visible("Reused public wallet"));
  await click("Add deposit");
  await has("Another note was added.");
  await click("Approve direct payment");
  await has("Payment simulated locally.");
  await has("External payment compiled");
  await expand("Contacts & deposits");
  await expand("Agent inbox");
  await click("Load sample request");
  const request = JSON.parse(await input("Payment request").inputValue());
  const clean = (text) =>
    assert.ok(
      !/"(privateKey|nullifierKey|storageKey|seed|nk|keyring|password)"/i.test(
        text,
      ),
    );
  clean(JSON.stringify(request));
  await click("Show request QR");
  const link = await input("Request link").inputValue();
  assert.ok(link.startsWith(base + "#request="));
  clean(decodeURIComponent(link));
  assert.ok(
    await page
      .getByAltText("Payment request QR")
      .evaluate(
        (img) => img.src.startsWith("data:image/") && img.naturalWidth > 100,
      ),
  );
  await click("Hide QR");
  await input("Payment request").fill("");
  await page.goto(link);
  await has(
    "Imported request. Check the full address before adding a contact.",
  );
  assert.ok(!page.url().includes("#"));
  await expand("Authorization & recipient limits");
  await input("Recipient cap").fill("20");
  assert.ok(await btn("Approve request").isDisabled());
  await input("Recipient cap").fill("100");
  await input("Authorization ends (local time)").fill("2020-01-01T00:00");
  assert.ok(await btn("Approve request").isDisabled());
  await input("Authorization ends (local time)").fill("");
  await expand("Authorization & recipient limits");
  await page.screenshot({ path: ".local/checks/inbox.png" });
  await click("Approve request");
  await has("Approved · local simulation only.");
  assert.ok(await btn("Approve request").isDisabled());
  const decisions = JSON.parse(await download("Export decisions"));
  assert.equal(decisions.events[0].state, "approved");
  assert.equal(decisions.txHash, null);
  await input("Payment instruction").fill("给 Research 10 用于报告");
  await click("Draft request");
  await has("Possible split payment. Review the combined amount.");
  await click("Reject request");
  await has("Request rejected.");
  await expand("Agent inbox");
  await expand("ARM note receipts");
  const exportName = "Export note · Research · 25 · batch 2";
  assert.ok(await btn(exportName).isDisabled());
  await input("Share amount and recipient").check();
  await click(exportName);
  await has(
    "This is a local warning. It cannot revoke files that were already exported.",
  );
  const opening = JSON.parse(await download("Download after warning"));
  assert.equal(opening.version, 2);
  await click("Verify Receipt");
  await click("Load last export");
  await has("Valid signature");
  assert.ok(await visible("ARM note verified"));
  await input("Signed receipt JSON").fill(
    JSON.stringify({ ...opening, amount: "9" }),
  );
  await has("Receipt mismatch. Invalid signature or modified JSON.");
  await click("Close");
  await expand("Batch payments");
  await input("Batch CSV").fill(outside + ",1,=invalid");
  await has("Line 1 · Unsafe formula or control character.");
  assert.ok(await btn("Approve CSV batch").isDisabled());
  await input("Batch CSV").fill(
    outside + ",2,Design\n" + request.recipient + ",3,Report",
  );
  await click("Approve CSV batch");
  await has("Batch compiled locally.");
  await click("Research");
  await expand("Forward earnings");
  await input("Direct recipient").selectOption({ label: "Studio" });
  await click("Approve direct payment");
  await has("Payment simulated locally.");
  await click("Boss Agent");
  await expand("Contacts & deposits");
  await click("Remove Studio");
  await has("Contact removed.");
  await page.setViewportSize({ width: 390, height: 844 });
  await expand("Agent inbox");
  await click("Load sample request");
  await click("Show request QR");
  await input("Request link").waitFor();
  await fits();
  await page.reload({ waitUntil: "networkidle" });
  await expand("Agent inbox");
  await input("Payment request").fill(JSON.stringify(request));
  await has("unspent ×");
  assert.ok(await btn("Approve request").isDisabled());
  clean(await page.evaluate(() => JSON.stringify(localStorage)));
  console.log(
    "R3 contacts, repeated deposits, worker forwarding, requests, QR, CSV, receipt v2, mocked RPC and exports passed.",
  );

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
