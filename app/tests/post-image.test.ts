import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Article } from "@/lib/content";
import { SEED_DELIVERY } from "@/lib/delivery";
import { imageType } from "@/lib/photos";
import { ART_H, ART_W, articleArt, artHead, photoPool, renderArt } from "@/lib/post-image";
import { SEED_PRICES } from "@/lib/prices";
import { postText, pricePosts, risky, sizePost, socialTick, type SocialData } from "@/lib/social";
import type { Tire } from "@/lib/types";

const NOON = new Date("2026-12-23T09:00:00Z");
const article = (h1: string, p: Partial<Article> = {}): Article => ({ slug: "a", h1, title: h1, description: "Описание", section: "blog", answer: "Короткий ответ на вопрос читателя.", keywords: [], relatedLinks: [], status: "published", checks: [], author: "agent", createdAt: "2026-12-20T10:00:00Z", publishedAt: "2026-12-20T10:00:00Z", reviewNote: "", blocks: [], ...p });
const tire = (id: string, brand: string, model: string, price: number, p: Partial<Tire> = {}): Tire => ({ id, slug: id, brand, brandSlug: brand.toLowerCase(), model, width: 205, profile: 55, diameter: 16, loadIndex: "94", speedIndex: "T", season: "winter", studded: true, runflat: false, dotYear: 0, price, euGrip: "C", euNoise: 70, country: "", image: `https://x.ru/foto/${id}-${id.repeat(10)}.jpg`, stock: [{ pointId: "supplier", qty: 12, readyDate: "" }], ...p } as Tire);
const TIRES = [tire("1", "Pirelli", "Ice Zero", 9000), tire("2", "Ikon", "Autograph Ice 9", 8000), tire("3", "Gislaved", "Nord Frost", 6000), tire("4", "Ikon", "Autograph Snow 3", 7000, { studded: false })];
const data: SocialData = { articles: [article("Давление в шинах")], tires: TIRES, prices: SEED_PRICES, zones: SEED_DELIVERY.zones, points: [{ name: "Юнона", hours: "Ежедневно 9:00–20:00" }], phone: "+7 (000) 000-00-00" };
const table = (rows: string[][]) => ({ type: "table" as const, caption: "Нормы", head: ["Что", "Сколько"], rows });

describe("картинка к посту: что рисуем", () => {
  it("размер — все модели одинаковыми строками, никто не выделен", () => {
    const art = sizePost(data, { slug: "205-55-r16", width: 205, profile: 55, diameter: 16 }, NOON)!.art!;
    if (art.kind !== "list") throw new Error(art.kind);
    expect(art.rows).toHaveLength(4);
    for (const r of art.rows) expect(Object.keys(r).sort()).toEqual(["name", "photo", "value"]);
    expect(art.foot).toContain("23 декабря 2026");
  });
  it("слов рекламы на картинках нет", () => {
    for (const p of pricePosts(data, NOON)) expect(risky(JSON.stringify(p.art))).toBe(false);
  });
  it("статья: короткая таблица, иначе фото по теме; к летней теме зимнюю шину не ставим", () => {
    expect(articleArt(article("Что взять в дорогу", { blocks: [table([["Лето", "1,6 мм"], ["Зима", "4 мм"]])] }), TIRES).kind).toBe("table");
    expect(articleArt(article("Что взять в дорогу", { blocks: [table([["Лето", "очень длинное пояснение, которое не поместится на картинку"], ["Зима", "4 мм"]])] }), TIRES).kind).toBe("photo");
    expect(articleArt(article("Летние шины для дачи"), TIRES)).toMatchObject({ kind: "text", text: "Короткий ответ на вопрос читателя." });
    expect(articleArt(article("Какая минимальная глубина протектора?"), TIRES)).toMatchObject({ kind: "scheme", scheme: "glubina" });
    // оценка в заголовке — без снимка конкретной модели
    for (const h of ["Самые надёжные шины", "Рейтинг шин", "Какие зимние шины выбрать"]) expect(articleArt(article(h), TIRES).kind).toBe("text");
  });
  it("заголовок короче, если мысль закончена до двоеточия", () => {
    expect(artHead("Самые тихие шины: как выбрать без гула")).toBe("Самые тихие шины");
    expect(artHead("Докатка: сколько можно ехать")).toBe("Докатка: сколько можно ехать");
  });
  it("одинаковые снимки не повторяются, порядок у поста постоянный", () => {
    const same = [tire("1", "Ikon", "A", 1), tire("5", "Ikon", "A", 1, { image: "https://x.ru/foto/5-1111111111.jpg" }), tire("6", "Ikon", "B", 1)];
    expect(photoPool(same, "x")).toHaveLength(2);
    expect(photoPool(same, "x")).toEqual(photoPool(same, "x"));
  });
  it("длинный текст укладывается в подпись Telegram, список не обрывается", () => {
    const items = Array.from({ length: 8 }, (_, i) => `Пункт ${i + 1} ${"слово ".repeat(14)}конец`);
    const t = postText(article("Стоит ли покупать бу шины", { answer: "Ответ на вопрос. ".repeat(30), blocks: [{ type: "h2", text: "Что смотреть" }, { type: "ul", items }] }));
    expect(t.length).toBeLessThanOrEqual(1024);
    expect(t.includes("Пункт 1") ? t.includes(items[7]) : true).toBe(true);
  });
});

describe("картинка к посту: отправка", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  const on = () => {
    vi.stubEnv("SHINTEKA_DATA_DIR", mkdtempSync(path.join(tmpdir(), "post-image-")));
    for (const [k, v] of Object.entries({ SOCIAL: "1", TELEGRAM_CHANNEL: "@test", TELEGRAM_BOT_TOKEN: "t", TELEGRAM_SHOP_BOT_NAME: "shop_bot", MAX_CHANNEL_ID: "", VK_GROUP_ID: "" })) vi.stubEnv(k, v);
  };
  it("рисуется PNG 1080×1350, даже когда фото не загрузились", async () => {
    vi.stubEnv("SHINTEKA_DATA_DIR", mkdtempSync(path.join(tmpdir(), "post-image-")));
    for (const p of [sizePost(data, { slug: "205-55-r16", width: 205, profile: 55, diameter: 16 }, NOON)!, ...pricePosts(data, NOON)]) {
      const b = await renderArt(p.art!);
      expect(imageType(b)).toBe("image/png");
      expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([ART_W, ART_H]);
    }
  });
  it("в Telegram уходит фото с подписью и кнопкой", async () => {
    on();
    const calls: [string, FormData][] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string, i: { body: FormData }) => { calls.push([u, i.body]); return new Response("{}"); }));
    expect(await socialTick(data, NOON)).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toMatch(/\/sendPhoto$/);
    expect(calls[0][1].get("caption")).toContain("Короткий ответ");
    expect(calls[0][1].get("reply_markup")).toContain("t.me/shop_bot");
    expect((calls[0][1].get("photo") as Blob).size).toBeGreaterThan(5000);
  });
  it("картинку не приняли — уходит текст; связь оборвалась — второй раз сразу не шлём", async () => {
    on();
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => { urls.push(u.split("/").at(-1)!); return new Response("{}", { status: u.endsWith("sendPhoto") ? 400 : 200 }); }));
    expect(await socialTick(data, NOON)).toHaveLength(1);
    expect(urls).toEqual(["sendPhoto", "sendMessage"]);
    on();
    const down = vi.fn(async () => { throw new Error("нет связи"); });
    vi.stubGlobal("fetch", down);
    expect(await socialTick(data, NOON)).toEqual([]);
    expect(down).toHaveBeenCalledTimes(1);
  });
  it("ВКонтакте: к записи прикреплено фото; не загрузилось — пост текстом", async () => {
    on();
    vi.stubEnv("TELEGRAM_CHANNEL", "");
    vi.stubEnv("VK_GROUP_ID", "123");
    vi.stubEnv("VK_TOKEN", "t");
    const posts: string[] = [];
    let type = "";
    const net = (ok: boolean) => vi.fn(async (u: string, i: { body: FormData | URLSearchParams }) => {
      if (u.endsWith("photos.getMessagesUploadServer")) return Response.json(ok ? { response: { upload_url: "https://pu.vk.com/c1/ss1/upload.php" } } : { error: { error_code: 15, error_msg: "нет прав" } });
      if (u.includes("upload.php")) { type = imageType(new Uint8Array(await ((i.body as FormData).get("photo") as Blob).arrayBuffer())) ?? ""; return Response.json({ server: 1, photo: "[{}]", hash: "h" }); }
      if (u.endsWith("photos.saveMessagesPhoto")) return Response.json({ response: [{ id: 7, owner_id: -123, access_key: "k" }] });
      posts.push(String((i.body as URLSearchParams).get("attachments")));
      return Response.json({ response: { post_id: 1 } });
    });
    vi.stubGlobal("fetch", net(true));
    expect(await socialTick(data, NOON)).toHaveLength(1);
    expect(type).toBe("image/jpeg");
    on();
    vi.stubEnv("TELEGRAM_CHANNEL", ""); vi.stubEnv("VK_GROUP_ID", "123"); vi.stubEnv("VK_TOKEN", "t");
    vi.stubGlobal("fetch", net(false));
    expect(await socialTick(data, NOON)).toHaveLength(1);
    expect(posts).toEqual(["photo-123_7_k", "null"]);
  });
});
