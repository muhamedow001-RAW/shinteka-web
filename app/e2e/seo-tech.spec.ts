import { expect, test } from "@playwright/test";

// Технический SEO на ключевых шаблонах страниц (полный обход — node ../tools/seo-audit.mjs)
const PAGES = ["/", "/shiny/", "/shiny/zimnie/205-55-r16/", "/shinomontazh/ceny/", "/shinomontazh/remont-shin/", "/voprosy/pochemu-vibriruet-rul/", "/shiny/ikon/", "/brendy/", "/tochki/"];

for (const path of PAGES) {
  test(`SEO ${path}: один h1, canonical, og:image, без noindex, все img с alt`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    // в тестах сайт собран с адресом тестового стенда; боевой домен проверяет tools/seo-audit.mjs
    expect(canonical).toBe(new URL(path, new URL(page.url()).origin).toString());
    expect(await page.locator('meta[property="og:image"]').getAttribute("content")).toContain(path.startsWith("/voprosy/") ? "/img/stati/balans.jpg" : "/opengraph-image.png"); // у статей картинка своя
    expect(await page.locator('meta[property="og:url"]').getAttribute("content")).toBe(canonical);
    expect(await page.locator('meta[name="robots"]').count()).toBe(0);
    expect(await page.locator("img:not([alt])").count()).toBe(0);
    const title = await page.title();
    expect(title.length).toBeGreaterThan(10);
    expect(title.length).toBeLessThanOrEqual(70);
  });
}

test("пагинация каталога: страница 2 — noindex, follow и canonical на себя", async ({ page }) => {
  await page.goto("/shiny/?page=2");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/shiny\/\?page=2$/);
  await expect(page.locator(".pager")).toBeVisible();
});

test("несуществующий адрес — честный 404, не soft 404", async ({ page }) => {
  const res = await page.goto("/shiny/net-takogo/");
  expect(res?.status()).toBe(404);
});

test("объединённые статьи: старый адрес — постоянная переадресация на новую", async ({ request }) => {
  for (const [from, to] of [
    ["/sovety/kogda-pereobuvatsya-v-spb/", "/voprosy/kogda-menyat-shiny-na-zimnie-spb/"],
    ["/blog/zima-v-lenoblasti/", "/blog/shiny-dlya-dachi-i-trassy/"],
  ]) {
    const r = await request.get(from, { maxRedirects: 0 });
    expect(r.status()).toBe(308);
    expect(r.headers().location).toBe(to);
    expect((await request.get(from)).status()).toBe(200);
  }
});
