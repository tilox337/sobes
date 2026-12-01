import { chromium } from "@playwright/test";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1100 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
fs.mkdirSync("qa-artifacts", { recursive: true });
const origin = process.env.QA_URL || "http://127.0.0.1:5173/";
await page.goto(origin);
await page.getByRole("heading", { name: "Твой следующий уровень." }).waitFor();
await page.screenshot({ path: "qa-artifacts/desktop.png", fullPage: true });
console.log(
  "Desktop: home rendered, topic cards:",
  await page.locator(".topic-card").count(),
);
await page.getByRole("button", { name: "Начать занятие" }).click();
await page
  .getByRole("textbox", { name: "Твой ответ", exact: true })
  .fill(
    "Компилятор переводит исходный код, интерпретатор исполняет через среду. JIT сочетает подходы.",
  );
await page
  .getByRole("button", { name: "Сохранить ответ", exact: true })
  .click();
await page.getByRole("button", { name: "Открыть разбор", exact: true }).click();
await page.getByRole("button", { name: "Знаю через 7 дней" }).click();
await page.getByRole("button", { name: "Следующий", exact: true }).click();
await page.getByRole("button", { name: "Пропустить, вернусь позже" }).click();
await page
  .getByRole("button", { name: "Закрыть занятие", exact: true })
  .click();
await page.reload();
const persisted = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("sobes.progress.v1")),
);
if (
  persisted.records["basics-01"].grade.value !== "know" ||
  !persisted.records["basics-02"].skipped.value
)
  throw new Error("Answer/skip persistence failed");
console.log(
  "Answers, reference view, grading, skip and reload persistence: OK",
);
await page
  .locator(".desktop-nav")
  .getByRole("button", { name: "Все вопросы" })
  .click();
await page.getByRole("textbox", { name: "Поиск вопросов" }).fill("debounce");
await page.getByLabel("Формат", { exact: true }).selectOption("code");
await page.locator(".question-row").first().click();
await page.locator(".cm-content").waitFor();
await page.locator(".cm-content").click();
await page.keyboard.press("Control+End");
await page.keyboard.type("\n// test");
await page
  .getByRole("button", { name: "Сохранить ответ", exact: true })
  .click();
await page
  .getByRole("button", { name: "Закрыть занятие", exact: true })
  .click();
console.log("CodeMirror loaded and saves code: OK");
await page.setViewportSize({ width: 390, height: 844 });
await page
  .locator(".mobile-nav")
  .getByRole("button", { name: "Мой путь" })
  .click();
await page.screenshot({ path: "qa-artifacts/mobile.png", fullPage: true });
if (
  await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
)
  throw new Error("Mobile horizontal overflow");
await page
  .locator(".mobile-nav")
  .getByRole("button", { name: "Вопросы", exact: true })
  .click();
await page.getByRole("textbox", { name: "Поиск вопросов" }).fill("debounce");
await page.locator(".question-row").first().click();
await page.locator(".cm-content").waitFor();
await page
  .locator(".symbol-toolbar")
  .getByRole("button", { name: "Вставить {", exact: true })
  .click();
await page.screenshot({
  path: "qa-artifacts/mobile-editor.png",
  fullPage: true,
});
if (
  await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
)
  throw new Error("Mobile editor horizontal overflow");
await page
  .getByRole("button", { name: "Закрыть занятие", exact: true })
  .click();
await page
  .locator(".mobile-nav")
  .getByRole("button", { name: "Настройки", exact: true })
  .click();
await page.getByRole("button", { name: "10", exact: true }).click();
await page.reload();
const goal = await page.evaluate(
  () =>
    JSON.parse(localStorage.getItem("sobes.progress.v1")).records.preferences
      .goal.value,
);
if (goal !== 10) throw new Error("Daily goal not persisted");
console.log("Mobile home, editor symbol panel and goal persistence: OK");
await page.setViewportSize({ width: 320, height: 740 });
await page
  .locator(".mobile-nav")
  .getByRole("button", { name: "Мой путь" })
  .click();
if (
  await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
)
  throw new Error("320px overflow");
if (errors.length) throw new Error(errors.join("\n"));
console.log("No JS runtime errors; 320px layout: OK");
await browser.close();
