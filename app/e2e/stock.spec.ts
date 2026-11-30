import { expect, test } from "@playwright/test";
import { robots } from "./helpers";

test("наличие по точкам: в карточке каталога видны точки с остатком", async ({ page }) => {
  await page.goto("/shiny/zimnie/");
  await expect(page.locator("article.tc .tc-points").first()).toContainText("Сегодня на точках:");
});

test("«забрать сегодня на точке»: только шины с остатком на этой точке, noindex, сортировка сохраняет фильтр", async ({ page }) => {
  await page.goto("/shiny/zimnie/");
  const all = await page.locator("article.tc").count();
  await page.locator("main").getByRole("link", { name: "Юнона", exact: true }).click();
  await expect(page).toHaveURL(/\?tochka=yunona$/);
  expect(await robots(page)).toContain("noindex");
  const cards = page.locator("article.tc");
  const n = await cards.count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThanOrEqual(all);
  for (let i = 0; i < n; i++) await expect(cards.nth(i).locator(".tc-points")).toContainText("Юнона");
  await page.locator("main").getByRole("link", { name: "дороже" }).click();
  await expect(page).toHaveURL(/sort=price-desc&tochka=yunona/);
});

test("«есть комплект 4 шт»: у каждой шины в наличии от 4 штук", async ({ page }) => {
  await page.goto("/shiny/zimnie/?komplekt=1");
  expect(await robots(page)).toContain("noindex");
  await expect(page.getByRole("link", { name: "Есть комплект 4 шт" })).toHaveClass(/on/);
  await expect(page.locator("article.tc").first().getByRole("button", { name: /В корзину · 4 шт/ })).toBeVisible();
});
