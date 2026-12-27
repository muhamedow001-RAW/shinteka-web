import { expect, test } from "@playwright/test";
import { money, openWinterCard } from "./helpers";

test("покупка: подбор 205/55 R16 зима → карточка → корзина с монтажом → заказ", async ({ page }) => {
  await openWinterCard(page);

  await page.locator(".pdp-buy").getByRole("button", { name: /В корзину · 4 шт/ }).click();
  await expect(page.locator(".pdp-buy .buy-next")).toContainText("В корзине 4 шт");
  await expect(page.locator(".pdp-buy").getByRole("link", { name: /Оформить заказ/ })).toHaveAttribute("href", "/korzina/");
  await expect(page.locator(".next-steps")).toContainText("Поставим в день получения");
  await expect(page.locator(".hdr-count")).toHaveText("4");

  await page.goto("/korzina/");
  await expect(page.locator(".cart-row")).toHaveCount(1);
  const total = page.locator(".total-line");
  await expect(total).toContainText("Монтаж");
  const parts = (await total.locator("div > :last-child").allTextContents()).map(money).filter((n) => n > 0);
  // Шины X + монтаж Y = Z
  expect(parts).toHaveLength(3);
  const [goods, mount, sum] = parts;
  expect([900, 1800, 2700, 3600]).toContain(mount); // R16 легковой: 900 ₽ за колесо (прайс владельца)
  expect(sum).toBe(goods + mount);
  await expect(page.getByRole("button", { name: /Оформить заказ/ })).toContainText(String(sum).replace(/\B(?=(\d{3})+$)/g, " "));

  // невалидный телефон → ошибка
  await page.locator("#cn").fill("Иван Тестов");
  await page.locator("#ct").fill("123");
  await page.getByLabel("Согласен на обработку персональных данных").check();
  await page.getByRole("button", { name: /Оформить заказ/ }).click();
  await expect(page.locator("form p[role=alert]")).toHaveText("Проверьте поля формы");
  await expect(page.locator(".field.err .msg")).toContainText("российский телефон");

  // валидный → номер заказа, корзина очищена
  await page.locator("#ct").fill("+7 921 000-00-00");
  await page.getByRole("button", { name: /Оформить заказ/ }).click();
  const ok = page.getByRole("status");
  await expect(ok).toContainText(/Заказ W[0-9A-Z]+ принят/);
  await expect(ok.getByRole("heading", { name: "Что дальше" })).toBeVisible();
  await expect(ok.getByRole("link", { name: "маршрут" })).toHaveAttribute("href", /yandex\.ru\/maps\/\?rtext=/);
  await expect(page.locator(".hdr-count")).toHaveCount(0);
});

test("онлайн-записи нет: /zapis/ ведёт на адреса точек, на странице точки — часы работы", async ({ page }) => {
  await page.goto("/zapis/");
  await expect(page).toHaveURL(/\/tochki\/$/);
  await page.goto("/shinomontazh/yunona/");
  await expect(page.getByRole("heading", { name: "Как попасть на монтаж" })).toBeVisible();
  await expect(page.locator("main")).toContainText("9:00–20:00");
  await expect(page.locator("main")).toContainText("в порядке живой очереди");
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t)).find((d) => [d["@type"]].flat().includes("AutoRepair"));
  expect(ld.openingHoursSpecification[0]).toMatchObject({ opens: "09:00", closes: "20:00" });
  expect(ld.openingHoursSpecification[0].dayOfWeek).toHaveLength(7);
  await expect(page.locator("form button", { hasText: /Записаться/ })).toHaveCount(0);
});

test("доставка: цены зон на странице, в корзине доставка вместо монтажа", async ({ page }) => {
  await page.goto("/dostavka/");
  const list = page.locator(".zones-list");
  await expect(list).toContainText("990");
  await expect(list).toContainText("1 290");
  await expect(list).toContainText("1 490");

  await openWinterCard(page);
  await page.locator(".pdp-buy").getByRole("button", { name: /В корзину · 4 шт/ }).click();
  await page.goto("/korzina/");
  await page.getByRole("radio", { name: "Доставка" }).click();
  await expect(page.locator(".mount-opts")).toHaveCount(0);
  await page.locator("#cz").selectOption("z1");
  const total = page.locator(".total-line");
  await expect(total).toContainText(/Доставка990/);
  await expect(total).not.toContainText("Монтаж");
});

test("страница размера и диаметра: таблица «цена комплекта с монтажом»", async ({ page }) => {
  await page.goto("/shiny/zimnie/r16/");
  const table = page.locator(".t-set");
  await expect(page.getByRole("heading", { name: "Зимние шины R16: цена комплекта с монтажом" })).toBeVisible();
  await table.getByRole("link", { name: "205/55 R16" }).click();
  await expect(page).toHaveURL(/205-55-r16\/$/);
  await expect(page.getByRole("heading", { name: /205\/55 R16: цена комплекта с монтажом/ })).toBeVisible();
  await table.getByRole("link").first().click();
  await expect(page.locator("h1")).toContainText("Шины");
  await expect(page).toHaveURL(/\/shiny\/[a-z]+\/[a-z0-9-]+\/$/);
});

test("поиск по части размера: «шины 215» → выбор размера → страница размера; «16 радиус» → все R16", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/poisk/?q=" + encodeURIComponent("шины 215 r16"));
  const rows = page.locator("section[aria-labelledby=poisk-sizes] li a");
  await expect(rows).toHaveCount(2); // 215/60 R16 и 215/65 R16
  await expect(rows.first()).toContainText("от");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await rows.filter({ hasText: "215/65 R16" }).click();
  await expect(page.locator("h1")).toContainText("215/65 R16");
  await page.goto("/poisk/?q=" + encodeURIComponent("шины 16 радиус"));
  await expect(page).toHaveURL(/\/shiny\/(zimnie\/|letnie\/)?r16\/$/);
});
