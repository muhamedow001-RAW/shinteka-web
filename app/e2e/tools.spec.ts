import { expect, test } from "@playwright/test";
import { noHorizontalScroll, robots } from "./helpers";

test("калькулятор: смена размера пересчитывает вердикт и пишет размеры в URL (noindex)", async ({ page }) => {
  await page.goto("/sovety/kalkulyator-shin/");
  expect(await robots(page)).not.toContain("noindex");
  await expect(page.locator("h1")).toHaveText("Шинный калькулятор");
  await expect(page.getByText("+1,7% по диаметру")).toBeVisible();
  await expect(page.getByText("Допустимо: 1,5–3%")).toBeVisible();
  // «Что изменится» — вывод словами (205/55 R16 → 215/55 R16: +5,5 мм по высоте, шире на 10 мм)
  await expect(page.getByRole("heading", { name: "Что изменится" })).toBeVisible();
  await expect(page.getByText("Машина станет выше на 5,5 мм.")).toBeVisible();
  await expect(page.getByText("Шина шире на 10 мм")).toBeVisible();
  await expect(page.getByRole("button", { name: "Скопировать ссылку на сравнение" })).toBeVisible();
  await page.locator("#bd").selectOption("18");
  await expect(page.locator("[aria-live=polite]")).toContainText("Не рекомендуется");
  await expect(page).toHaveURL(/\?a=205-55-16&b=215-55-18$/);
  await expect(page.getByRole("link", { name: "Показать шины 215/55 R18" })).toHaveAttribute("href", "/shiny/215-55-r18/");

  await page.goto("/sovety/kalkulyator-shin/?a=205-55-16&b=225-45-17");
  expect(await robots(page)).toContain("noindex");
  await expect(page.locator("#bw")).toHaveValue("225");
  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(canonical).toMatch(/\/sovety\/kalkulyator-shin\/$/);
});

test("калькулятор: мусор в параметрах → значения по умолчанию", async ({ page }) => {
  const res = await page.goto("/sovety/kalkulyator-shin/?a=<x>&b=999-99-99");
  expect(res?.status()).toBe(200);
  await expect(page.locator("#aw")).toHaveValue("205");
});

test("прайс монтажа: калькулятор по размеру, таблица комплекта, доп. работы", async ({ page }) => {
  await page.goto("/shinomontazh/ceny/");
  await expect(page.locator("h1")).toHaveText("Цены на шиномонтаж в Санкт-Петербурге");
  const out = page.locator(".mc-total");
  await page.getByLabel("Ваш размер шин").fill("205/55 R16");
  await expect(out).toHaveText(/3\s600\s₽/); // 4 × 900
  await page.getByRole("radiogroup", { name: "Сколько колёс" }).getByRole("radio", { name: "2", exact: true }).click();
  await expect(out).toHaveText(/1\s800\s₽/);
  await page.getByLabel("Ваш размер шин").fill("245/40 R18"); // низкий профиль → вторая таблица
  await expect(page.getByRole("radio", { name: /Низкий профиль/ })).toHaveAttribute("aria-checked", "true");
  await expect(out).toHaveText(/2\s700\s₽/); // 2 × 1350
  await page.getByRole("checkbox", { name: /Мойка колеса/ }).uncheck();
  await expect(out).toHaveText(/2\s400\s₽/); // без мойки: 2 × (300+300+300+300)
  const row = page.locator("table.pr-main tr", { hasText: "R16" });
  await expect(row.locator("td").nth(2)).toContainText("3 600");
  await expect(page.locator(".pr-list")).toContainText("Утилизация шины");
});

test("ремонт шин: цены из прайса, что чинят, ссылка с шиномонтажа", async ({ page }) => {
  await page.goto("/shinomontazh/");
  await page.getByRole("link", { name: "Цены на ремонт шин →" }).click();
  await expect(page.locator("h1")).toHaveText("Ремонт шин и проколов в Санкт-Петербурге");
  await expect(page.locator("tr", { hasText: "Установка жгута" })).toContainText("400 ₽");
  await expect(page.locator("tr", { hasText: "Установка грибка" })).toContainText("от 700 ₽");
  await expect(page.locator("tr", { hasText: "грыжа" })).toContainText("ездить нельзя");
});

test.describe("мобильный 375px", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  test("калькулятор и прайс без горизонтальной прокрутки", async ({ page }) => {
    await page.goto("/sovety/kalkulyator-shin/");
    await noHorizontalScroll(page);
    await page.goto("/shinomontazh/ceny/");
    await noHorizontalScroll(page);
    await page.goto("/shinomontazh/remont-shin/");
    await noHorizontalScroll(page);
  });
});

test("калькулятор §7.2: диски и ET, отчёт, альтернативы из каталога, американский формат", async ({ page }) => {
  await page.goto("/sovety/kalkulyator-shin/?a=205-55-16&b=215-55-16&rim=1&ra=6.5-40&rb=7-40");
  await page.getByRole("tab", { name: "Посадка и ET" }).click();
  await expect(page.locator("svg[aria-label='Посадка шины на диск и вылет ET']")).toContainText("к крылу +6,4 мм");
  await expect(page.getByText("сходство геометрии")).toBeVisible();
  const alt = page.locator("table").filter({ hasText: "В каталоге" });
  await expect(alt).toContainText("225/45 R17");
  await alt.getByRole("button", { name: "225/45 R17" }).click();
  await expect(page.locator("#bw")).toHaveValue("225");
  await page.getByRole("radiogroup", { name: "Новое колесо: формат размера" }).getByRole("radio", { name: "Американский" }).click();
  await expect(page).toHaveURL(/b=\d{2}x[\d.]+-\d{2}/);
  await page.getByRole("button", { name: "Магистраль 130" }).click();
  await expect(page.getByText(/На приборе:\s*130 км\/ч/)).toBeVisible();
});
