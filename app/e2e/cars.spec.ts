import { expect, test } from "@playwright/test";

test("шины по марке авто: список → машина → размеры, цены монтажа, поиск", async ({ page }) => {
  await page.goto("/shiny/na-avto/");
  await expect(page.locator("h1")).toHaveText("Шины по марке авто");
  await page.locator("main").getByRole("link", { name: /LADA Vesta/ }).click();
  await expect(page.locator("h1")).toHaveText("Шины на Ладу Весту: размеры и цены");
  await expect(page.locator("main")).toContainText("185/65 R15");
  await expect(page.locator("main")).not.toContainText(/undefined|NaN|Infinity/);
  await expect(page.locator("main")).toContainText("Проверено 24.12.2026");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/poisk/?q=" + encodeURIComponent("шины на весту"));
  await expect(page).toHaveURL(/\/shiny\/na-avto\/lada-vesta\/$/);
  expect((await page.goto("/shiny/na-avto/net-takoy/"))?.status()).toBe(404);
});
