import { expect, test } from "@playwright/test";
import { openWinterCard } from "./helpers";

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

test("телефон: ошибка → фокус на поле; обрыв связи не теряет данные и не создаёт второй заказ; после заказа видно «Спасибо»", async ({ page }) => {
  await openWinterCard(page);
  await page.locator(".pdp-buy").getByRole("button", { name: /В корзину/ }).click();
  await page.goto("/korzina/");
  const send = page.getByRole("button", { name: /Оформить заказ/ });
  await page.locator("#cn").fill("Пётр Телефонов");
  await page.locator("#ct").fill("123");
  await page.getByLabel("Согласен на обработку персональных данных").check();
  await send.click();
  await expect(page.locator("#ct")).toBeFocused();

  // сервер заказ принял, но ответ до телефона не дошёл
  await page.locator("#ct").fill("+7 921 555-44-33");
  let first = "";
  await page.route("**/korzina/", async (route) => {
    if (route.request().method() !== "POST" || first) return route.continue();
    first = (await (await route.fetch()).text()).match(/Заказ (W[A-Z0-9]{10}) принят/)?.[1] ?? "нет";
    await route.abort();
  });
  await send.click();
  await expect(page.locator("form p[role=alert]")).toContainText("Нет связи");
  await expect(page.locator("#cn")).toHaveValue("Пётр Телефонов");
  await send.click();
  await expect(page.locator(".done")).toContainText(first);
  await expect(page.locator(".done .ok-box")).toBeInViewport();
});

test("шина из корзины ушла из продажи — сообщаем, а не молча пустая корзина", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("shinteka-cart-v1", JSON.stringify([{ tireId: "нет-такой", qty: 4 }])));
  await page.goto("/korzina/");
  await expect(page.locator("main")).toContainText("больше нет в продаже");
});
