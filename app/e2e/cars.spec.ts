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
  // норма давления: таблица на странице машины и марки
  await expect(page.getByRole("heading", { name: "Давление в шинах Лада Веста" })).toBeVisible();
  await expect(page.locator("main")).toContainText("2,2 / 2,2");
  await page.goto("/shiny/na-avto/haval-jolion/");
  await expect(page.locator("main")).toContainText("В руководстве к Jolion цифр нет");
  await page.goto("/poisk/?q=" + encodeURIComponent("шины на весту"));
  await expect(page).toHaveURL(/\/shiny\/na-avto\/lada-vesta\/$/);
  await page.goto("/poisk/?q=" + encodeURIComponent("шины на ниву"));
  await expect(page).toHaveURL(/\/shiny\/na-avto\/niva\/$/);
  await expect(page.locator("h1")).toHaveText("Шины на Ниву: размеры и цены");
  await expect(page.locator("main")).not.toContainText(/undefined|NaN|Infinity/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 375, height: 812 });
  // цена комплекта видна на телефоне без прокрутки таблицы
  expect(await page.locator(".table-scroll").evaluateAll((els) => els.every((e) => e.scrollWidth <= e.clientWidth))).toBe(true);
  await page.locator("main").getByRole("link", { name: "LADA Niva Travel" }).first().click();
  await expect(page).toHaveURL(/lada-niva-travel\/$/);
  expect((await page.goto("/shiny/na-avto/net-takoy/"))?.status()).toBe(404);
});
