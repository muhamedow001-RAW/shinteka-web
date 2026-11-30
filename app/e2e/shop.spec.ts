import { expect, test } from "@playwright/test";
import { money, openWinterCard } from "./helpers";

test("покупка: подбор 205/55 R16 зима → карточка → корзина с монтажом → заказ", async ({ page }) => {
  await openWinterCard(page);

  await page.locator(".pdp-buy").getByRole("button", { name: /В корзину · 4 шт/ }).click();
  await expect(page.locator(".pdp-buy").getByRole("button", { name: "Добавлено ✓" })).toBeVisible();
  await expect(page.locator(".hdr-count")).toHaveText("4");

  await page.goto("/korzina/");
  await expect(page.locator(".cart-row")).toHaveCount(1);
  const total = page.locator(".total-line");
  await expect(total).toContainText("монтаж");
  const parts = (await total.locator("span, b").allTextContents()).map(money).filter((n) => n > 0);
  // Шины X + монтаж Y = Z
  expect(parts).toHaveLength(3);
  const [goods, mount, sum] = parts;
  expect(mount).toBe(2400); // R16 из MOUNTING_PRICE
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
  await expect(page.locator(".hdr-count")).toHaveCount(0);
});

test("запись на монтаж: точка → дата → время → успех", async ({ page }) => {
  await page.goto("/zapis/");
  const points = page.locator("label.bk-point");
  await expect(points.first()).toBeVisible();
  await points.nth(1).click();
  // завтра — чтобы не зависеть от текущего часа
  await page.locator("button.bk-day").nth(1).click();
  const slot = page.locator(".bk-slots button.slot:not([disabled])").first();
  const time = (await slot.textContent())!.trim();
  await slot.click();
  await expect(slot).toHaveAttribute("aria-pressed", "true");
  await page.locator("#bn").fill("Иван Тестов");
  await page.locator("#bp").fill("89210000000");
  await page.getByLabel(/Согласен на обработку персональных данных/).check();
  await page.getByRole("button", { name: `Записаться на ${time}` }).click();
  await expect(page.getByRole("status")).toContainText(new RegExp(`в ${time}\\. Номер записи Z[0-9A-Z]+`));
});
