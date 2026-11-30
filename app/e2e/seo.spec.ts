import { expect, test } from "@playwright/test";
import { jsonLd, money, noHorizontalScroll, openWinterCard, robots } from "./helpers";

const LISTING = "/shiny/zimnie/205-55-r16/";

test.describe("404", () => {
  test("несуществующая страница → 404", async ({ page }) => {
    const res = await page.goto("/takoy-stranicy-net/");
    expect(res?.status()).toBe(404);
  });

  test("неизвестный сегмент каталога /shiny/xxx/ → 404 и noindex", async ({ page }) => {
    const res = await page.goto("/shiny/xxx/");
    expect(res?.status()).toBe(404);
    expect(await robots(page)).toContain("noindex");
  });

  test("несуществующая шина → 404", async ({ page }) => {
    const res = await page.goto("/shina/net-takoy-shiny/");
    expect(res?.status()).toBe(404);
  });
});

test.describe("листинг", () => {
  test("минимальная цена в <title> == минимальной цене в листинге", async ({ page }) => {
    await page.goto(LISTING);
    const title = await page.title();
    const m = title.match(/ от ([\d\s\u00a0\u202f]+)₽/);
    expect(m, `в title нет «от N ₽»: ${title}`).not.toBeNull();
    const prices = (await page.locator("article.tc .tc-price").allTextContents()).map(money);
    expect(prices.length).toBeGreaterThan(0);
    expect(money(m![1])).toBe(Math.min(...prices));
  });

  test("?sort= → robots noindex, canonical без параметров", async ({ page }) => {
    await page.goto(`${LISTING}?sort=price-desc`);
    expect(await robots(page)).toContain("noindex");
    const canonical = await page.locator('link[rel="canonical"]').first().getAttribute("href");
    expect(canonical).not.toContain("sort=");
  });

  test("без ?sort= посадочная индексируется", async ({ page }) => {
    await page.goto(LISTING);
    expect(await robots(page)).not.toContain("noindex");
  });

  // БАГ: next.config.ts без `trailingSlash: true` — Next отдаёт 308 со /shiny/zimnie/205-55-r16/ на адрес без слеша,
  // а canonical, sitemap и ссылки — со слешем (canonical ведёт на редирект). Снять fixme после правки конфига.
  test("канонический URL со слешем отдаётся 200 без редиректа", async ({ request }) => {
    const res = await request.get(LISTING, { maxRedirects: 0 });
    expect(res.status(), `location: ${res.headers()["location"]}`).toBe(200);
  });

  // Редирект на канонический порядок сегментов тимлид делает в main (proxy.ts / страница листинга).
  // Снять fixme после влития.
  test("переставленный порядок /shiny/205-55-r16/zimnie/ → 301/308 на /shiny/zimnie/205-55-r16/", async ({ request }) => {
    const res = await request.get("/shiny/205-55-r16/zimnie/", { maxRedirects: 0 });
    expect([301, 308]).toContain(res.status());
    expect(res.headers()["location"]).toMatch(/\/shiny\/zimnie\/205-55-r16\/?$/);
  });
});

test.describe("карточка", () => {
  test("ровно один JSON-LD Product с одним Offer, цена совпадает со страницей", async ({ page }) => {
    await openWinterCard(page);
    const all = (await jsonLd(page)) as Record<string, unknown>[];
    const products = all.filter((x) => x["@type"] === "Product");
    expect(products).toHaveLength(1);
    const offers = products[0].offers as Record<string, unknown> | Record<string, unknown>[];
    expect(Array.isArray(offers)).toBe(false);
    const offer = offers as Record<string, unknown>;
    expect(offer["@type"]).toBe("Offer");
    expect(offer.priceCurrency).toBe("RUB");
    const shown = money((await page.locator(".pdp-buy .tc-price").first().textContent()) ?? "");
    expect(Number(offer.price)).toBe(shown);
  });
});

const PAGES = ["/", "/shiny/", "/shiny/zimnie/", LISTING, "/shiny/r16/", "/shiny/letnie/", "/korzina/", "/zapis/", "/shinomontazh/", "/tochki/"];

test.describe("мета и JSON-LD на всех основных страницах", () => {
  for (const url of PAGES) {
    test(`${url}: title/description без пустых подстановок, JSON-LD парсится`, async ({ page }) => {
      const res = await page.goto(url);
      expect(res?.status()).toBe(200);
      const title = await page.title();
      const desc = (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
      expect(title.length).toBeGreaterThan(0);
      for (const [name, s] of [["title", title], ["description", desc]] as const) {
        expect(s, `${name}: ${s}`).not.toMatch(/undefined|NaN|null|\s:\s|\s{2,}|Москв/i);
        expect(s.trim(), `${name} с пробелами по краям`).toBe(s);
      }
      await jsonLd(page); // JSON.parse бросит на невалидном
    });
  }

  test("карточка: title/description без пустых подстановок", async ({ page }) => {
    await openWinterCard(page);
    const title = await page.title();
    const desc = (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
    for (const s of [title, desc]) expect(s).not.toMatch(/undefined|NaN|null|\s:\s|\s{2,}|Москв/i);
  });
});

test.describe("мобильный 375px — нет горизонтальной прокрутки", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test("главная", async ({ page }) => {
    await page.goto("/");
    await noHorizontalScroll(page);
  });
  test("листинг", async ({ page }) => {
    await page.goto(LISTING);
    await noHorizontalScroll(page);
  });
  test("карточка", async ({ page }) => {
    await page.goto(LISTING);
    await page.locator("article.tc a.tc-link").first().click();
    await expect(page).toHaveURL(/\/shina\//);
    await noHorizontalScroll(page);
  });
});
