import { expect, test } from "@playwright/test";

test("фиды, llms.txt и ключ IndexNow отдаются", async ({ request }) => {
  const feed = await request.get("/feed/yandex.xml");
  expect(feed.status()).toBe(200);
  expect(feed.headers()["content-type"]).toContain("xml");
  const xml = await feed.text();
  expect(xml).toMatch(/<yml_catalog date="[\d-]+T[\d:]+\+03:00">/);
  const url = xml.match(/<offer [\s\S]*?<url>https?:\/\/[^/]+([^<]+)<\/url>/)![1];
  expect((await request.get(url)).status()).toBe(200);
  expect(await (await request.get("/feed/rss.xml")).text()).toContain("<rss");
  const llms = await (await request.get("/llms.txt")).text();
  expect(llms).toContain("# Шинтека");
  expect(llms).not.toMatch(/undefined|NaN|Infinity/);
});

test("разметка магазина и точки: одна компания, точка — шинный магазин и сервис", async ({ page }) => {
  await page.goto("/shinomontazh/yunona/");
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
  const org = ld.find((x) => [x["@type"]].flat().includes("OnlineStore"));
  const shop = ld.find((x) => [x["@type"]].flat().includes("TireShop"));
  expect(shop.parentOrganization["@id"]).toBe(org["@id"]);
  expect(org.hasMerchantReturnPolicy.merchantReturnDays).toBe(7);
});

test("галочка «большая машина» меняет сумму в корзине", async ({ page }) => {
  await page.goto("/shiny/");
  await page.locator('a[href^="/shina/"]').first().click();
  await page.getByRole("button", { name: /в корзину/i }).first().click();
  await page.goto("/korzina/");
  const box = page.getByLabel(/Кроссовер, внедорожник или минивэн/);
  const btn = page.getByRole("button", { name: /Оформить заказ/ });
  const before = await btn.textContent();
  await box.check();
  await expect(btn).not.toHaveText(before!);
});

test("/sitemap.xml — общий список карт, каждая открывается", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const maps = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(maps.length).toBeGreaterThanOrEqual(3);
  for (const m of maps) expect((await request.get(m)).status(), m).toBe(200);
});
