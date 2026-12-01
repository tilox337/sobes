import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { emptyState, patchState } from "../src/core.js";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
});
const old = patchState(
  emptyState(),
  "basics-01",
  {
    text: "Старый ответ",
    submittedText: "Старый ответ",
    submittedAt: 100,
    bookmarked: true,
  },
  "old-device",
  100,
);
await context.addInitScript((seed) => {
  if (!localStorage.getItem("sobes.progress.v1"))
    localStorage.setItem("sobes.progress.v1", JSON.stringify(seed));
}, old);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(15000);
page.setDefaultNavigationTimeout(30000);
await page.goto(process.env.QA_URL || "http://127.0.0.1:5173/");
await page.getByRole("button", { name: /В дороге/ }).click();
console.log("Commute session opened");
assert.equal(await page.locator(".choice-option").count(), 4);
assert.equal(await page.locator(".answer-area textarea").count(), 0);
await page
  .getByRole("button", { name: "Проверить ответ", exact: true })
  .click();
assert.equal(await page.locator(".choice-result").count(), 0);
await page
  .locator(".choice-option")
  .filter({ has: page.locator('input[value="option-1"]') })
  .click();
await page
  .getByRole("button", { name: "Проверить ответ", exact: true })
  .click();
await page.locator(".choice-result.incorrect").waitFor();
assert.equal(await page.locator(".choice-option.correct").count(), 1);
let state = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("sobes.progress.v1")),
);
assert.equal(state.records["quiz-basics-01"].choiceCorrect.value, false);
assert.equal(state.records["quiz-basics-01"].grade.value, "again");
await page
  .locator(".choice-option")
  .filter({ has: page.locator('input[value="option-0"]') })
  .click();
await page
  .getByRole("button", { name: "Проверить ещё раз", exact: true })
  .click();
await page.locator(".choice-result.correct").waitFor();
console.log("Wrong answer, correct answer and retry verified");
state = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("sobes.progress.v1")),
);
assert.equal(state.records["quiz-basics-01"].choiceCorrect.value, true);
assert.equal(state.records["basics-01"].text.value, "Старый ответ");
fs.mkdirSync("qa-artifacts", { recursive: true });
await page.screenshot({
  path: "qa-artifacts/choice-mobile.png",
  fullPage: true,
});
if (
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
)
  throw new Error("Choice layout overflow");
await page.getByRole("button", { name: "Следующий", exact: true }).click();
await page.getByRole("button", { name: "Пропустить, вернусь позже" }).click();
await page
  .getByRole("button", { name: "Закрыть занятие", exact: true })
  .click();
await page.reload();
await page.getByRole("button", { name: "Продолжить занятие" }).click();
await page.getByRole("button", { name: "Предыдущий", exact: true }).click();
await page.getByRole("button", { name: "Предыдущий", exact: true }).click();
await page.locator(".choice-result.correct").waitFor();
await page
  .getByRole("button", { name: "Закрыть занятие", exact: true })
  .click();
await page
  .locator(".mobile-nav")
  .getByRole("button", { name: "Вопросы", exact: true })
  .click();
await page.getByLabel("Формат", { exact: true }).selectOption("choice");
await page.getByText("Найдено:", { exact: false }).waitFor();
assert.match(await page.locator(".list-heading").innerText(), /72/);
await page.setViewportSize({ width: 320, height: 740 });
await page.locator(".question-row").first().click();
if (
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
)
  throw new Error("320px choice overflow");
assert.deepEqual(errors, []);
console.log(
  "Choice UI: wrong/correct checks, retry, skip, persisted selection, old answers, catalog filter and 320/390px layout: OK",
);
await browser.close();
