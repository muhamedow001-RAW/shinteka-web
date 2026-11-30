import { expect, type Page } from "@playwright/test";

/** «5 200 ₽» / «5 200 ₽» → 5200 */
export const money = (s: string) => Number(s.replace(/[^\d]/g, ""));

export async function jsonLd(page: Page): Promise<unknown[]> {
  const raw = await page.locator('script[type="application/ld+json"]').allTextContents();
  return raw.map((t) => JSON.parse(t)); // бросит, если какой-то JSON-LD невалиден
}

export async function robots(page: Page) {
  const meta = page.locator('meta[name="robots"]');
  if ((await meta.count()) === 0) return ""; // нет тега — значит index,follow по умолчанию
  return (await meta.first().getAttribute("content")) ?? "";
}

export async function noHorizontalScroll(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw, `scrollWidth ${sw} > clientWidth ${cw}`).toBeLessThanOrEqual(cw);
}

/** Карточка 205/55 R16 зима с остатком ≥4 — путь, которым идёт покупатель */
export async function openWinterCard(page: Page) {
  await page.goto("/");
  const picker = page.locator("form.picker");
  await picker.locator("#pw").selectOption("205");
  await picker.locator("#pp").selectOption("55");
  await picker.locator("#pd").selectOption("16");
  await picker.locator("#ps").selectOption("zimnie");
  await picker.getByRole("button", { name: "Подобрать" }).click();
  await expect(page).toHaveURL(/\/shiny\/zimnie\/205-55-r16\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Зимние шины 205/55 R16");
  const card = page.locator("article.tc").filter({ has: page.getByRole("button", { name: /В корзину · 4 шт/ }) }).first();
  await card.locator("a.tc-link").click();
  await expect(page).toHaveURL(/\/shina\/.+-205-55-r16-/);
}
