import { describe, expect, it, vi } from "vitest";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import robots from "@/app/robots";

describe("SEO-помощники", () => {
  it("title: короткий — с суффиксом бренда, длинный — без него и без хвоста", () => {
    expect(fitTitle("Шины R16")).toBe("Шины R16");
    expect(fitTitle("Зимние шины шипованные 205/55 R16 купить в СПб — от 6 270 ₽, 4 модели")).toEqual({ absolute: "Зимние шины шипованные 205/55 R16 купить в СПб — от 6 270 ₽, 4 модели" });
    const t = fitTitle("Зимние шины шипованные Yokohama R16 купить в СПб — от 9 170 ₽, 1 модель");
    expect(typeof t === "object" && t.absolute.length).toBeLessThanOrEqual(70);
    // бренд + шипы + размер: без «, N моделей» всё ещё > 70 — убираем цену, «купить в СПб» остаётся
    expect(fitTitle("Зимние шины шипованные Ikon Tyres 265/70 R17 купить в СПб — от 14 100 ₽, 1 модель")).toEqual({ absolute: "Зимние шины шипованные Ikon Tyres 265/70 R17 купить в СПб" });
    const long = fitTitle("Очень длинный заголовок без запятых и тире который никак не помещается в семьдесят знаков никогда");
    expect(typeof long === "object" && long.absolute.length).toBeLessThanOrEqual(70);
    expect(typeof long === "object" && long.absolute.endsWith(" ")).toBe(false);
  });
  it("description ≤ 160 и не обрывается посередине слова", () => {
    const d = fitDesc("Слово ".repeat(60));
    expect(d.length).toBeLessThanOrEqual(161);
    expect(d.endsWith("…")).toBe(true);
    expect(fitDesc("Коротко.")).toBe("Коротко.");
  });
  it("og: адрес страницы и картинка превью 1200×630", () => {
    const o = og("/shiny/");
    expect(o.url).toBe("/shiny/");
    expect(o.images[0]).toMatchObject({ url: "/opengraph-image.png", width: 1200, height: 630 });
  });
  it("robots: служебное закрыто; адреса с метками открыты — иначе Яндекс не склеит их с чистыми", () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    for (const rule of rules) {
      const dis = [rule.disallow].flat();
      for (const d of ["/admin", "/api", "/korzina", "/zakaz"]) expect(dis).toContain(d);
      expect(dis).not.toContain("/");
      expect(dis).not.toContain("/*?");
    }
    expect([r.sitemap].flat().every((s) => String(s).startsWith("https://"))).toBe(true);
  });
  it("robots: SITE_CLOSED=1 закрывает весь сайт, пустое значение — нет", () => {
    vi.stubEnv("SITE_CLOSED", "1");
    expect(robots().rules).toEqual([{ userAgent: "*", disallow: "/" }]);
    vi.stubEnv("SITE_CLOSED", "");
    expect([robots().rules].flat()).toHaveLength(2);
    vi.unstubAllEnvs();
  });
});

describe("метаданные роботам — сразу в <head> (htmlLimitedBots)", async () => {
  const re = (await import("../next.config")).default.htmlLimitedBots as RegExp;
  it.each([
    "Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)",
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Mozilla/5.0 (compatible; Mail.RU_Bot/2.0; +http://go.mail.ru/help/robots)",
    "facebookexternalhit/1.1",
    "TelegramBot (like TwitterBot)",
    "Mozilla/5.0 (compatible; vkShare; +http://vk.com/dev/Share)",
    "WhatsApp/2.23",
  ])("%s", (ua) => expect(re.test(ua)).toBe(true));
  it("обычный браузер — потоковая отдача", () => expect(re.test("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe(false));
});
