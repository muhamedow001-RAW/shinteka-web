import { expect, test, type Page } from "@playwright/test";

// Каркас админки (этап 1 редизайна): своё приложение без шапки сайта, меню по группам, поиск Ctrl+K, телефон.
// Вход один на весь файл: у входа лимит 5 попыток за 15 минут.
test.describe.configure({ mode: "serial" });

let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await page.goto("/admin/vhod/");
  // на странице входа меню админки нет
  await expect(page.locator(".adm-side")).toHaveCount(0);
  await page.getByLabel("Пароль").fill("e2e-admin-password"); // тестовый пароль из playwright.config, не рабочий
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/$/);
});
test.afterAll(async () => page.close());

test("админка без шапки сайта: меню по группам, верхняя панель, ссылка на сайт", async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/");
  await expect(page.locator(".hdr, .ftr, .tabbar, .secbar")).toHaveCount(0);
  const side = page.getByRole("complementary", { name: "Разделы админки" });
  for (const g of ["Главное", "Продажи и клиенты", "Каталог и услуги", "Контент и бизнес", "Система"]) await expect(side.getByText(g, { exact: true })).toBeVisible();
  await expect(side.getByRole("link", { name: "Сводка" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Открыть сайт" })).toHaveAttribute("target", "_blank");

  await side.getByRole("link", { name: "Цены на услуги" }).click();
  await expect(page).toHaveURL(/\/admin\/ceny\/$/);
  await expect(page.locator(".adm-title")).toHaveText("Цены на услуги");
  await expect(page.getByRole("link", { name: "На сайте" })).toHaveAttribute("href", "/shinomontazh/ceny/");

  // свернуть меню — остаются иконки, состояние помнится после перезагрузки
  await page.getByRole("button", { name: "Свернуть меню" }).click();
  await expect(page.locator(".adm-app")).toHaveClass(/is-collapsed/);
  await page.reload();
  await expect(page.locator(".adm-app")).toHaveClass(/is-collapsed/);
  await expect(side.getByRole("link", { name: "Заказы" })).toBeVisible(); // подпись — во всплывающей подсказке
  await page.getByRole("button", { name: "Развернуть меню" }).click();
  await expect(page.locator(".adm-app")).not.toHaveClass(/is-collapsed/);
});

test("поиск Ctrl+K: раздел с клавиатуры, бренд, размер на сайте", async () => {
  await page.goto("/admin/");
  await page.keyboard.press("Control+k");
  const box = page.getByRole("dialog", { name: "Поиск по админке" });
  await expect(box).toBeVisible();
  await page.keyboard.type("зоны доставки");
  await expect(box.getByRole("option").first()).toContainText("Доставка");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/dostavka\/$/);
  await expect(box).toHaveCount(0);

  await page.getByRole("button", { name: /Поиск по админке/ }).click();
  await page.keyboard.type("kumho");
  await expect(page.getByRole("option", { name: /Kumho/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Поиск по админке" })).toHaveCount(0);

  await page.keyboard.press("Control+k");
  await page.keyboard.type("205 55 16");
  await expect(page.getByRole("option", { name: /Шины 205\/55 R16/ })).toBeVisible();
});

test("телефон: меню выезжает, без горизонтальной прокрутки", async () => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/admin/zakazy/");
  const side = page.getByRole("complementary", { name: "Разделы админки" });
  await expect(side).not.toBeInViewport();
  await page.getByRole("button", { name: "Меню", exact: true }).click();
  await expect(side).toBeInViewport();
  await side.getByRole("link", { name: "Звонки" }).click();
  await expect(page).toHaveURL(/\/admin\/zvonki\/$/);
  await expect(side).not.toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("выход возвращает на страницу входа", async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/");
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page).toHaveURL(/\/admin\/vhod\/$/);
  await page.goto("/admin/zakazy/");
  await expect(page).toHaveURL(/\/admin\/vhod\/$/);
});
