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

test("цены: сумма операций на лету, расхождение в ячейке, «= сумма», несохранённые правки, сохранение и откат", async () => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/ceny/");
  await expect(page.locator("form[data-ready]")).toHaveCount(1);
  const note = page.locator(".adm-note");
  await expect(note).toContainText("Итог не равен сумме операций");
  const before = Number((await note.textContent())!.match(/в (\d+)/)![1]);
  await expect(page.getByText("Изменений нет")).toBeVisible();

  // правим операцию — сумма пересчитывается сразу, кнопка сохранения подсвечена
  const table = page.locator("section.panel").first();
  const sumCell = table.locator(".adm-sum-row td").nth(1);
  const was = Number((await sumCell.textContent())!.replace(/\D/g, ""));
  const cell = table.locator("tbody tr").first().locator("input").first();
  const v = Number(await cell.inputValue());
  await cell.fill(String(v + 100)); // первая правка после загрузки — раньше терялась
  await expect(sumCell).toHaveText((was + 100).toLocaleString("ru-RU"));
  await expect(page.getByText("Есть несохранённые изменения")).toBeVisible();

  // уход со страницы с правками — предупреждение; «Отмена» оставляет на странице
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("complementary", { name: "Разделы админки" }).getByRole("link", { name: "Доставка" }).click();
  await expect(page).toHaveURL(/\/admin\/ceny\/$/);

  // итог этой колонки теперь не равен сумме — подсвечен; «= сумма» подставляет её в итог
  await expect(page.locator(".adm-mis")).toHaveCount(before + 1);
  const total = table.locator(".adm-total-row input").first();
  await table.locator(".adm-total-row td").nth(1).getByRole("button", { name: /Подставить сумму операций/ }).click();
  await expect(total).toHaveValue(String(was + 100));
  await expect(page.locator(".adm-mis")).toHaveCount(before);

  await page.getByRole("button", { name: "Сохранить прайс" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Прайс сохранён" })).toBeVisible();
  await expect(page.getByText("Изменений нет")).toBeVisible();

  // версия до сохранения — в списке; откат возвращает исходный прайс (остальные тесты считают по нему)
  await page.reload();
  await expect(page.locator("form[data-ready]")).toHaveCount(1);
  await expect(total).toHaveValue(String(was + 100));
  await page.locator(".adm-versions summary").click();
  const rows = page.locator(".adm-versions tbody tr");
  await expect(rows.first()).toContainText("значени");
  page.once("dialog", (d) => d.accept());
  await rows.last().getByRole("button", { name: "Откатить" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Версия возвращена" })).toBeVisible();
  await page.reload();
  await expect(total).toHaveValue(String(was));
  await expect(cell).toHaveValue(String(v));
  await expect(page.locator(".adm-mis")).toHaveCount(before);
});

test("выход возвращает на страницу входа", async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/");
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page).toHaveURL(/\/admin\/vhod\/$/);
  await page.goto("/admin/zakazy/");
  await expect(page).toHaveURL(/\/admin\/vhod\/$/);
});
