import { expect, test } from "@playwright/test";
import { noHorizontalScroll, robots } from "./helpers";

test("калькулятор: смена размера пересчитывает вердикт и пишет размеры в URL (noindex)", async ({ page }) => {
  await page.goto("/sovety/kalkulyator-shin/");
  expect(await robots(page)).not.toContain("noindex");
  await expect(page.locator("h1")).toHaveText("Шинный калькулятор");
  await expect(page.getByText("+1,7 % по диаметру")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Допустимо, проверьте арки" })).toBeVisible();
  // «Что изменится» — вывод словами (205/55 R16 → 215/55 R16: +5,5 мм по высоте, шире на 10 мм)
  await expect(page.getByRole("heading", { name: "Что изменится в машине" })).toBeVisible();
  await expect(page.getByText("Машина станет выше на 5,5 мм.")).toBeVisible();
  await expect(page.getByText("Шина шире на 10 мм")).toBeVisible();
  await expect(page.getByRole("button", { name: "Скопировать ссылку на сравнение" })).toBeVisible();
  await page.locator("#bd").selectOption("18");
  await expect(page.getByRole("heading", { name: "Не рекомендуем" })).toBeVisible();
  await expect(page).toHaveURL(/\?a=205-55-16&b=215-55-18$/);

  await page.goto("/sovety/kalkulyator-shin/?a=205-55-16&b=225-45-17");
  expect(await robots(page)).toContain("noindex");
  await expect(page.locator("#bw")).toHaveValue("225");
  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(canonical).toMatch(/\/sovety\/kalkulyator-shin\/$/);
});

test("калькулятор: колёса, вкладки, шины нового размера из наличия", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/sovety/kalkulyator-shin/");
  // подписи над колёсами появляются, когда загрузился рисующий блок (или его запасной вид)
  await expect(page.locator("#calc-scene")).toContainText("Новое выше на 11 мм");
  await page.getByRole("tab", { name: "Наложение" }).click();
  await expect(page.locator("#calc-scene")).toContainText("штатное");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "На авто" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#calc-scene")).toContainText("Шина ближе к арке на 5,5 мм");
  await page.getByRole("button", { name: "Кроссовер" }).click();
  // размер из каталога → товар с ценой и ссылкой на карточку
  await page.getByRole("button", { name: "Сравнить 225/45 R17" }).click();
  await expect(page.getByRole("heading", { name: "Шины 225/45 R17 в наличии" })).toBeVisible();
  await expect(page.locator('a[href^="/shina/"]').filter({ hasText: "₽" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Поменять размеры местами" }).click();
  await expect(page).toHaveURL(/\?a=225-45-17&b=205-55-16$/);
  expect(errors).toEqual([]);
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
  test("калькулятор: размер выбирается в шторке снизу", async ({ page }) => {
    await page.goto("/sovety/kalkulyator-shin/");
    await expect(page.locator("#bw")).toBeHidden();
    await page.locator("#chip-b").click();
    await expect(page.locator("#bw")).toBeVisible();
    await page.locator("#bw").selectOption("225");
    await page.getByRole("button", { name: "Готово" }).click();
    await expect(page.locator("#bw")).toBeHidden();
    await expect(page.locator("#chip-b")).toContainText("225/55 R16");
    await expect(page.locator("#chip-b")).toBeFocused();
  });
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
  await expect(page.locator("svg[aria-label='Посадка шины на диск и вылет ET']")).toContainText("К крылу: ближе на 5,0 мм");
  await expect(page.getByText("Сходство геометрии")).toBeVisible();
  await page.getByRole("button", { name: "Сравнить 225/45 R17" }).click();
  await expect(page.locator("#bw")).toHaveValue("225");
  await page.getByRole("group", { name: "Новое колесо" }).getByRole("button", { name: /Дюймовый размер/ }).click();
  await expect(page).toHaveURL(/b=\d{2}x[\d.]+-\d{2}/);
  await page.getByRole("button", { name: "Магистраль 130" }).click();
  await expect(page.getByText(/На приборе\s*130\s*км\/ч/).first()).toBeVisible();
});
