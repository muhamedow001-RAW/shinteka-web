import { expect, test } from "@playwright/test";
import { noHorizontalScroll, robots } from "./helpers";

test("калькулятор: смена размера пересчитывает вердикт и пишет размеры в URL (noindex)", async ({ page }) => {
  await page.goto("/sovety/kalkulyator-shin/");
  expect(await robots(page)).not.toContain("noindex");
  await expect(page.locator("h1")).toHaveText("Шинный калькулятор");
  await expect(page.getByText("+1,7% по диаметру")).toBeVisible();
  await page.locator("#bd").selectOption("18");
  await expect(page.getByText("Не рекомендуется")).toBeVisible();
  await expect(page).toHaveURL(/\?a=205-55-16&b=215-55-18$/);
  await expect(page.getByRole("link", { name: "Показать шины 215/55 R18" })).toHaveAttribute("href", "/shiny/215-55-r18/");

  await page.goto("/sovety/kalkulyator-shin/?a=205-55-16&b=225-45-17");
  expect(await robots(page)).toContain("noindex");
  await expect(page.locator("#bw")).toHaveValue("225");
  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(canonical).toMatch(/\/sovety\/kalkulyator-shin\/$/);
});

test("калькулятор: мусор в параметрах → значения по умолчанию", async ({ page }) => {
  const res = await page.goto("/sovety/kalkulyator-shin/?a=<x>&b=999-99-99");
  expect(res?.status()).toBe(200);
  await expect(page.locator("#aw")).toHaveValue("205");
});

test("прайс монтажа: матрица по диаметрам, R16 замена = цена из корзины", async ({ page }) => {
  await page.goto("/shinomontazh/ceny/");
  await expect(page.locator("h1")).toHaveText("Цены на шиномонтаж");
  const row = page.locator("table").first().locator("tr", { hasText: "R16" });
  await expect(row.locator("td").nth(1)).toContainText("2 400");
});

test.describe("мобильный 375px", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  test("калькулятор и прайс без горизонтальной прокрутки", async ({ page }) => {
    await page.goto("/sovety/kalkulyator-shin/");
    await noHorizontalScroll(page);
    await page.goto("/shinomontazh/ceny/");
    await noHorizontalScroll(page);
  });
});
