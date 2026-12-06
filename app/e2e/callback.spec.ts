import { expect, test } from "@playwright/test";

// 12:00 и 23:30 по Москве (UTC+3)
const DAY = new Date("2026-12-07T09:00:00Z");
const NIGHT = new Date("2026-12-07T20:30:00Z");

test("днём: «Перезвоните мне» в подвале → форма → заявка принята", async ({ page }) => {
  await page.clock.setFixedTime(DAY);
  await page.goto("/kontakty/");
  await page.locator("footer").getByRole("button", { name: "Перезвоните мне" }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByRole("heading", { name: "Перезвоним вам" })).toBeVisible();
  await expect(dlg.getByLabel("Как можно скорее")).toBeChecked();
  await dlg.getByRole("button", { name: "Жду звонка" }).click(); // пусто — браузер не отправит
  await expect(dlg.getByRole("heading", { name: "Перезвоним вам" })).toBeVisible();
  await dlg.getByLabel("Телефон").fill("+7 921 555-44-33");
  await dlg.getByLabel(/Что хотели уточнить/).fill("Есть ли 205/55 R16 на Руставели?");
  await dlg.getByRole("checkbox").check();
  await dlg.getByRole("button", { name: "Жду звонка" }).click();
  await expect(dlg.getByRole("heading", { name: "Спасибо!" })).toBeVisible();
  await dlg.getByRole("button", { name: "Закрыть" }).last().click();
  await expect(dlg).toBeHidden();
});

test("ночью: номер телефона не набирается — окно «Сейчас поздно» с заявкой", async ({ page }) => {
  await page.clock.setFixedTime(NIGHT);
  await page.goto("/kontakty/");
  const tel = page.locator("footer a[href^='tel:']").first();
  await tel.click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByRole("heading", { name: "Сейчас поздно для звонка" })).toBeVisible();
  await expect(dlg).toContainText("с 9:00 до 20:00");
  await expect(dlg.getByLabel("Утром")).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(dlg).toBeHidden();
});

test("днём ссылка tel: работает как обычно (окно не перехватывает)", async ({ page }) => {
  await page.clock.setFixedTime(DAY);
  await page.goto("/kontakty/");
  const prevented = await page.evaluate(() => {
    const a = document.querySelector("footer a[href^='tel:']") as HTMLAnchorElement;
    const ev = new MouseEvent("click", { bubbles: true, cancelable: true });
    a.addEventListener("click", (e) => e.preventDefault(), { once: true }); // не уходить со страницы
    let byRoot = false;
    document.addEventListener("click", (e) => { byRoot = e.defaultPrevented; }, { once: true, capture: false });
    a.dispatchEvent(ev);
    return byRoot && !!document.querySelector("dialog[open]");
  });
  expect(prevented).toBe(false);
  await expect(page.getByRole("dialog")).toBeHidden();
});
