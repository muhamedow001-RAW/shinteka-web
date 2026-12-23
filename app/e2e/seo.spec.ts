import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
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

const PAGES = ["/", "/shiny/", "/shiny/zimnie/", LISTING, "/shiny/r16/", "/shiny/letnie/", "/korzina/", "/shinomontazh/", "/tochki/"];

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
      expect(await page.locator("main").innerText(), "текст страницы").not.toMatch(/undefined|NaN/);
    });
  }

  test("«Летние шины»: размеры с ценой переобувки и вопросы — и в сезон, и вне сезона", async ({ page }) => {
    await page.goto("/shiny/letnie/");
    await expect(page.getByRole("heading", { name: "Размеры летних шин и цена переобувки" })).toBeVisible();
    await expect(page.getByRole("row", { name: /R16/ })).toContainText("₽");
    const all = (await jsonLd(page)) as Record<string, unknown>[];
    expect(all.filter((x) => x["@type"] === "FAQPage")).toHaveLength(1);
  });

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

test.describe("страница модели", () => {
  test("бренд → модель: размеры, цены, разметка, карточка ведёт обратно", async ({ page }) => {
    await page.goto("/shiny/ikon/");
    await page.locator("a.brand-model").first().click();
    await expect(page).toHaveURL(/\/shiny\/ikon\/[a-z0-9-]+\/$/);
    const path = new URL(page.url()).pathname;
    await expect(page.locator("h1")).toContainText("Ikon");
    expect(await page.locator('link[rel="canonical"]').first().getAttribute("href")).toContain(path);
    // в title и разметке — минимальная цена из карточек страницы
    const min = Math.min(...(await page.locator("article.tc .tc-price").allTextContents()).map(money));
    expect(money((await page.title()).match(/ от ([\d\s\u00a0\u202f]+)₽/)![1])).toBe(min);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x)).find((x) => x["@type"] === "Product");
    expect(ld.offers.lowPrice).toBe(min);
    await page.locator("table.t tbody a").first().click();
    await expect(page).toHaveURL(/\/shina\//);
    await expect(page.locator(`a[href="${path}"]`)).toHaveCount(1);
  });

  test("на телефоне страница модели без горизонтальной прокрутки", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/shiny/ikon/");
    await page.goto((await page.locator("a.brand-model").first().getAttribute("href"))!);
    await noHorizontalScroll(page);
    // цена за комплект видна без прокрутки таблицы вбок
    const box = await page.locator("table.t-fit tbody tr").first().locator("td").last().boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);
    // запас под более широкий системный шрифт: таблица помещается и на экране 340
    await page.setViewportSize({ width: 340, height: 740 });
    const t = await page.locator(".table-scroll").first().evaluate((e) => e.scrollWidth - e.clientWidth);
    expect(t).toBeLessThanOrEqual(0);
  });

  test("модель ушла из каталога: страница жива, предлагает замену; проданная карточка ведёт на неё", async ({ page }) => {
    const file = path.join(__dirname, "..", "data-e2e", "models-seen.json");
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ "ikon/test-ice-1": { brandSlug: "ikon", slug: "test-ice-1", brand: "Ikon Tyres", line: "Test Ice 1", name: "Ikon Tyres Test Ice 1", season: "winter", studded: true, hasSuv: false, sizes: ["205/55 R16"], count: 5, cards: ["ikon-tyres-ikon-test-ice-1"], seenAt: new Date().toISOString().slice(0, 10) } }));
    try {
      await page.setViewportSize({ width: 360, height: 740 });
      const res = await page.goto("/shina/ikon-tyres-ikon-test-ice-1-205-55-r16-94t-777/");
      expect(res?.status()).toBe(200);
      await expect(page).toHaveURL(/\/shiny\/ikon\/test-ice-1\/$/);
      await expect(page.locator("h1")).toHaveText("Шины Ikon Tyres Test Ice 1");
      await expect(page.locator(".lead")).toContainText("Сейчас нет в наличии");
      await expect(page.locator("a.brand-model").first()).toBeVisible();
      await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
      await noHorizontalScroll(page);
      expect(await (await page.request.get("/sitemap/landings.xml")).text()).toContain("/shiny/ikon/test-ice-1/");
    } finally {
      rmSync(file, { force: true });
    }
  });

  test("модель + диаметр: страница диаметра, соседние диаметры; нет диаметра → страница модели", async ({ page }) => {
    await page.goto("/shiny/ikon/");
    const model = (await page.locator("a.brand-model").first().getAttribute("href"))!;
    await page.goto(model);
    const d = Number((await page.locator("table.t tbody td a").first().textContent())!.match(/R(\d{2})/)![1]);
    // страница диаметра есть всегда, когда диаметр в наличии (в поиске — только с порогом и при нескольких диаметрах)
    const res = await page.goto(`${model}r${d}/`);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toContainText(`R${d}`);
    expect(await page.locator('link[rel="canonical"]').first().getAttribute("href")).toContain(`${model}r${d}/`);
    for (const t of await page.locator("table.t tbody td a").allTextContents()) expect(t).toContain(`R${d}`);
    await expect(page.locator(`nav a[href="${model}"], a[href="${model}"]`).first()).toBeVisible();
    // такого диаметра у модели нет → временно на страницу модели
    await page.goto(`${model}r99/`);
    await expect(page).toHaveURL(new RegExp(`${model.replace(/\//g, "\\/")}$`));
  });

  test("неизвестная модель бренда → 404", async ({ page }) => {
    expect((await page.goto("/shiny/ikon/net-takoy-modeli/"))?.status()).toBe(404);
  });
});
