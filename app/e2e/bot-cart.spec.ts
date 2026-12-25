import { expect, test } from "@playwright/test";

test("ссылка из бота собирает корзину: шина, количество, точка, монтаж", async ({ page }) => {
  // берём настоящую шину каталога: её номер лежит в корзине после обычного «В корзину»
  await page.goto("/shiny/zimnie/");
  await page.getByRole("button", { name: /^В корзину/ }).first().click();
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem("shinteka-cart-v1")!)[0].tireId as string);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/korzina/?zakaz=${id}.2.yanino.0`);
  await expect(page).toHaveURL(/\/korzina\/$/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("shinteka-cart-v1"))).toBe(JSON.stringify([{ tireId: id, qty: 2 }]));
  await expect(page.locator("select").filter({ has: page.locator('option[value="yanino"]') })).toHaveValue("yanino");
  // чужая или испорченная ссылка корзину не меняет
  await page.goto("/korzina/?zakaz=netu.4.yunona.1");
  await expect(page).toHaveURL(/\/korzina\/$/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("shinteka-cart-v1")!).length)).toBe(1);
});
