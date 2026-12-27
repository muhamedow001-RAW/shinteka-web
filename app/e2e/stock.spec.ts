import { expect, test } from "@playwright/test";
import { robots } from "./helpers";

test("наличие по точкам: в карточке каталога видны точки с остатком", async ({ page }) => {
  await page.goto("/shiny/zimnie/");
  await expect(page.locator("article.tc .tc-points").first()).toContainText("Сегодня на точках:");
});

test("«забрать сегодня на точке»: только шины с остатком на этой точке, noindex, сортировка сохраняет фильтр", async ({ page }) => {
  await page.goto("/shiny/zimnie/");
  const all = await page.locator("article.tc").count();
  await page.locator("summary", { hasText: "Забрать сегодня" }).click();
  await page.locator("main").getByRole("link", { name: "Юнона", exact: true }).click();
  await expect(page).toHaveURL(/\?tochka=yunona$/);
  await expect.poll(() => robots(page)).toContain("noindex"); // после перехода метка приходит чуть позже адреса
  const cards = page.locator("article.tc");
  const n = await cards.count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThanOrEqual(all);
  for (let i = 0; i < n; i++) await expect(cards.nth(i).locator(".tc-points")).toContainText("Юнона");
  await page.locator("main").getByRole("link", { name: "дороже" }).click();
  await expect(page).toHaveURL(/sort=price-desc&tochka=yunona/);
});

test("страница размера: подбор свёрнут в строку, «Изменить» раскрывает форму, список закрывается по Esc", async ({ page }) => {
  await page.goto("/shiny/zimnie/205-55-r16/");
  const picker = page.locator("form.picker");
  await expect(picker).toBeHidden();
  await page.locator(".pick > summary").click();
  await picker.locator("#pd").selectOption("17");
  await picker.getByRole("button", { name: "Подобрать" }).click();
  await expect(page).toHaveURL(/\/shiny\/zimnie\/205-55-r17\/$/);
  await expect(page.locator(".pick > summary")).toContainText("205/55 R17");
  await expect(picker).toBeHidden();
  await page.goto("/shiny/zimnie/");
  const brand = page.locator("summary", { hasText: "Бренд" });
  await brand.click();
  await expect(page.locator(".drop[open]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".drop[open]")).toHaveCount(0);
  await expect(brand).toBeFocused();
});

test.describe("телефон: вид каталога", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  test("первая шина с кнопкой видна сразу; фильтр открывается листом снизу", async ({ page }) => {
    await page.goto("/shiny/zimnie/205-55-r16/");
    await expect(page.locator("article.tc").first().getByRole("button", { name: /В корзину/ })).toBeInViewport({ ratio: 1 });
    const brand = page.locator("summary", { hasText: "Бренд" });
    await brand.scrollIntoViewIfNeeded();
    await brand.click();
    await expect(page.locator(".drop[open] .drop-body a").first()).toBeInViewport({ ratio: 1 });
    await page.locator("h1").click({ force: true });
    await expect(page.locator(".drop[open]")).toHaveCount(0);
  });
  test("карточка: полоса «цена + В корзину» есть, пока не видна основная кнопка", async ({ page }) => {
    await page.goto("/shiny/zimnie/205-55-r16/");
    await page.locator("article.tc a.tc-link").first().click();
    await expect(page).toHaveURL(/\/shina\//);
    const bar = page.locator(".buybar");
    await expect(bar.getByRole("button", { name: /В корзину/ })).toBeInViewport({ ratio: 1 });
    await page.locator(".buy-act .btn").first().scrollIntoViewIfNeeded();
    await page.locator(".buy-act").evaluate((e) => e.scrollIntoView({ block: "center" }));
    await expect(bar).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await bar.getByRole("button", { name: /В корзину/ }).click();
    await expect(bar.getByRole("link", { name: /Оформить/ })).toHaveAttribute("href", "/korzina/");
  });
});

test("«есть комплект 4 шт»: у каждой шины в наличии от 4 штук", async ({ page }) => {
  await page.goto("/shiny/zimnie/?komplekt=1");
  expect(await robots(page)).toContain("noindex");
  await expect(page.getByRole("link", { name: "Есть комплект 4 шт" })).toHaveClass(/on/);
  await expect(page.locator("article.tc").first().getByRole("button", { name: /В корзину · 4 шт/ })).toBeVisible();
});
