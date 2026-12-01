import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { emptyState } from "../src/core.js";
const browser = await chromium.launch({ channel: "chrome", headless: true });
let cloud = emptyState();
let puts = 0;
let offline = false;
const one = await browser.newContext(),
  two = await browser.newContext();
const config = {
  binId: "000000000000000000000000",
  key: "test-only-not-a-real-key",
  keyType: "access",
};
for (const context of [one, two]) {
  await context.addInitScript((c) => {
    localStorage.setItem("sobes.connection.v1", JSON.stringify(c));
  }, config);
  await context.route("https://api.jsonbin.io/**", async (route) => {
    if (offline) return route.abort("internetdisconnected");
    const request = route.request();
    if (request.method() === "PUT") {
      cloud = request.postDataJSON();
      puts++;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ record: cloud }),
    });
  });
}
const a = await one.newPage(),
  b = await two.newPage();
await Promise.all([
  a.goto("http://127.0.0.1:5173/"),
  b.goto("http://127.0.0.1:5173/"),
]);
await Promise.all([
  a.locator(".sync-pill.synced").waitFor(),
  b.locator(".sync-pill.synced").waitFor(),
]);
await a.getByRole("button", { name: "Начать занятие" }).click();
await a
  .getByRole("textbox", { name: "Твой ответ", exact: true })
  .fill("Ответ с компьютера");
await a.getByRole("button", { name: "Сохранить ответ", exact: true }).click();
await a.getByRole("button", { name: "Закрыть занятие", exact: true }).click();
await a.locator(".sync-pill").click();
await a.locator(".sync-pill.synced").waitFor();
await b.locator(".sync-pill").click();
await b.locator(".sync-pill.synced").waitFor();
const phone = await b.evaluate(() =>
  JSON.parse(localStorage.getItem("sobes.progress.v1")),
);
assert.equal(phone.records["basics-01"].text.value, "Ответ с компьютера");
await b.getByRole("button", { name: "Продолжить занятие" }).click();
await b.getByRole("button", { name: "Следующий", exact: true }).click();
await b
  .getByRole("textbox", { name: "Твой ответ", exact: true })
  .fill("Другой ответ с телефона");
await b.getByRole("button", { name: "Сохранить ответ", exact: true }).click();
await b.getByRole("button", { name: "Закрыть занятие", exact: true }).click();
await b.locator(".sync-pill").click();
await b.locator(".sync-pill.synced").waitFor();
await a.locator(".sync-pill").click();
await a.locator(".sync-pill.synced").waitFor();
let computer = await a.evaluate(() =>
  JSON.parse(localStorage.getItem("sobes.progress.v1")),
);
assert.equal(
  computer.records["basics-02"].text.value,
  "Другой ответ с телефона",
);
assert.equal(computer.records["basics-01"].text.value, "Ответ с компьютера");
offline = true;
await a.getByRole("button", { name: "Продолжить занятие" }).click();
await a
  .getByRole("textbox", { name: "Твой ответ", exact: true })
  .fill("Черновик без сети");
await a.getByRole("button", { name: "Закрыть занятие", exact: true }).click();
await a.locator(".sync-pill").click();
await a.locator(".sync-pill.error").waitFor();
computer = await a.evaluate(() =>
  JSON.parse(localStorage.getItem("sobes.progress.v1")),
);
assert.equal(computer.records["basics-02"].text.value, "Черновик без сети");
offline = false;
await a.locator(".sync-pill").click();
await a.locator(".sync-pill.synced").waitFor();
assert.equal(cloud.records["basics-02"].text.value, "Черновик без сети");
console.log(
  `Two isolated devices, read/merge/write, offline retention and reconnect: OK (${puts} writes)`,
);
await browser.close();
// Verify the real provided read/update key without creating test progress.
const real = JSON.parse(
  fs.readFileSync(".connection.local", "utf8").replace(/^\uFEFF/, ""),
);
const headers = {
  "Content-Type": "application/json",
  [real.keyType === "master" ? "X-Master-Key" : "X-Access-Key"]: real.key,
};
const get = await fetch(`https://api.jsonbin.io/v3/b/${real.binId}/latest`, {
  headers,
});
assert.equal(get.status, 200);
const current = await get.json();
assert.equal(current.record.app, "sobes");
const put = await fetch(`https://api.jsonbin.io/v3/b/${real.binId}`, {
  method: "PUT",
  headers: { ...headers, "X-Bin-Versioning": "false" },
  body: JSON.stringify(current.record),
});
assert.equal(put.status, 200);
console.log(
  "Real JSONBin key: read + update verified; no test answers uploaded.",
);
