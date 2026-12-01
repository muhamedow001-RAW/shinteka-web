import { expect, test } from "@playwright/test";
import { noHorizontalScroll } from "./helpers";

test("десктоп: «Каталог шин» открывает мега-меню, ссылка ведёт на посадочную, Esc закрывает", async ({ page }) => {
  await page.goto("/");
  const btn = page.getByRole("button", { name: "Каталог шин" });
  const menu = page.locator("#catalog-menu");
  await expect(menu).toBeHidden();
  await btn.click();
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("link", { name: /Зимние шипованные/ })).toHaveAttribute("href", "/shiny/zimnie/shipovannye/");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await btn.click();
  await menu.getByRole("link", { name: "R16", exact: true }).click();
  await expect(page).toHaveURL(/\/shiny\/r16\/$/);
  await expect(menu).toBeHidden();
});

test("десктоп: жёлтая кнопка «Адреса шиномонтажа» в шапке, подвал с адресами точек", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("header").getByRole("link", { name: "Адреса шиномонтажа" })).toHaveAttribute("href", "/tochki/");
  await expect(page.locator("a[href^='/zapis']")).toHaveCount(0);
  const footer = page.locator("footer");
  await expect(footer.getByRole("heading", { name: "Контакты" })).toBeVisible();
  await expect(footer.locator(".ftr-addr li")).not.toHaveCount(0);
});

test("шины с установкой: 200, FAQ и цены", async ({ page }) => {
  const res = await page.goto("/shiny-s-ustanovkoy/");
  expect(res?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveText("Шины с установкой в Санкт-Петербурге");
  await expect(page.locator("table tr", { hasText: "R16" }).first()).toContainText("3 600");
});

test.describe("телефон 375px", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test("нижняя панель: каталог открывается на весь экран и закрывается; звонок и точки доступны", async ({ page }) => {
    await page.goto("/");
    const bar = page.getByRole("navigation", { name: "Основная навигация" });
    await expect(bar).toBeVisible();
    await expect(bar.getByRole("link", { name: "Позвонить" })).toHaveAttribute("href", /^tel:/);
    await expect(bar.getByRole("link", { name: "Точки" })).toHaveAttribute("href", "/tochki/");
    await bar.getByRole("button", { name: "Каталог" }).click();
    const menu = page.locator("#catalog-menu");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link", { name: "Шиномонтаж", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Закрыть меню" }).click();
    await expect(menu).toBeHidden();
    await expect(page.locator("header").getByRole("link", { name: /Позвонить/ })).toBeVisible();
    await noHorizontalScroll(page);
  });
});
