import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Article } from "@/lib/content";
import { SEED_DELIVERY } from "@/lib/delivery";
import { imageType } from "@/lib/photos";
import { ART_H, ART_W, articleArts, artHead, renderArt } from "@/lib/post-image";
import { STOCK, stockFor } from "@/lib/post-photos";
import { SEED_PRICES } from "@/lib/prices";
import { postText, pricePosts, risky, sizePost, socialTick, type SocialData } from "@/lib/social";
import type { Tire } from "@/lib/types";

const NOON = new Date("2026-12-23T09:00:00Z");
const article = (h1: string, p: Partial<Article> = {}): Article => ({ slug: "a", h1, title: h1, description: "Описание", section: "blog", answer: "Короткий ответ на вопрос читателя.", keywords: [], relatedLinks: [], status: "published", checks: [], author: "agent", createdAt: "2026-12-20T10:00:00Z", publishedAt: "2026-12-20T10:00:00Z", reviewNote: "", blocks: [], ...p });
const tire = (id: string, brand: string, model: string, price: number, p: Partial<Tire> = {}): Tire => ({ id, slug: id, brand, brandSlug: brand.toLowerCase(), model, width: 205, profile: 55, diameter: 16, loadIndex: "94", speedIndex: "T", season: "winter", studded: true, runflat: false, dotYear: 0, price, euGrip: "C", euNoise: 70, country: "", image: `https://x.ru/foto/${id}-${id.repeat(10)}.jpg`, stock: [{ pointId: "supplier", qty: 12, readyDate: "" }], ...p } as Tire);
const TIRES = [tire("1", "Pirelli", "Ice Zero", 9000), tire("2", "Ikon", "Autograph Ice 9", 8000), tire("3", "Gislaved", "Nord Frost", 6000), tire("4", "Ikon", "Autograph Snow 3", 7000, { studded: false })];
const data: SocialData = { articles: [article("Давление в шинах")], tires: TIRES, prices: SEED_PRICES, zones: SEED_DELIVERY.zones, points: [{ name: "Юнона", hours: "Ежедневно 9:00–20:00" }], phone: "+7 (000) 000-00-00" };
const table = (rows: string[][]) => ({ type: "table" as const, caption: "Нормы", head: ["Что", "Сколько"], rows });
const withTable = article("Давление в шинах", { blocks: [table([["Лето", "1,6 мм"], ["Зима", "4 мм"]])] });

describe("картинка к посту: что рисуем", () => {
  it("размер — все модели одинаковыми строками, никто не выделен", () => {
    const art = sizePost(data, { slug: "205-55-r16", width: 205, profile: 55, diameter: 16 }, NOON)!.arts![1];
    if (art.kind !== "list") throw new Error(art.kind);
    expect(art.rows).toHaveLength(4);
    for (const r of art.rows) expect(Object.keys(r).sort()).toEqual(["name", "photo", "value"]);
    expect(art.foot).toContain("23 декабря 2026");
  });
  it("слов рекламы на картинках нет", () => {
    for (const p of pricePosts(data, NOON)) expect(risky(JSON.stringify(p.arts))).toBe(false);
  });
  it("статья: обложка и второй снимок, таблица — если помещается", () => {
    const kinds = (rows: string[][]) => articleArts(article("Что взять в дорогу", { blocks: [table(rows)] })).map((x) => x.kind);
    expect(kinds([["Лето", "1,6 мм"], ["Зима", "4 мм"]])).toEqual(["cover", "shot", "table"]);
    expect(kinds([["Лето", "очень длинное пояснение, которое не поместится на картинку"], ["Зима", "4 мм"]])).toEqual(["cover", "shot"]);
  });
  it("снимки по теме: два разных, у каждого есть источник; летом — без снега, недавние не повторяются", () => {
    const list = readFileSync("../tools/stock/photos.txt", "utf8").trim().split(/\r?\n/).map((l) => l.split(" "));
    expect(list.map((l) => l[0]).sort()).toEqual([...STOCK].sort());
    expect(list.every((l) => l.length === 3)).toBe(true);
    for (const h1 of JSON.parse(readFileSync("content/articles.json", "utf8")).map((a: Article) => a.h1)) {
      const [a, b] = stockFor({ slug: h1, h1 });
      expect(STOCK, h1).toContain(a);
      expect(STOCK, h1).toContain(b);
      expect(a, h1).not.toBe(b);
    }
    const pool = Array.from({ length: 20 }, (_, i) => stockFor({ slug: `s${i}`, h1: "Как выбрать летние шины" })).flat();
    expect(pool.some((p) => /sneg|zim|led|gorod/.test(p))).toBe(false);
    const [a] = stockFor({ slug: "x", h1: "Как тормозить на льду" });
    expect(stockFor({ slug: "x", h1: "Как тормозить на льду" }, new Set([a]))[0]).not.toBe(a);
  });
  it("заголовок короче, если мысль закончена до двоеточия", () => {
    expect(artHead("Самые тихие шины: как выбрать без гула")).toBe("Самые тихие шины");
    expect(artHead("Докатка: сколько можно ехать")).toBe("Докатка: сколько можно ехать");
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
      expect(p.arts!.length).toBeGreaterThan(1);
      for (const art of p.arts!) {
        const b = await renderArt(art);
        expect(imageType(b)).toBe("image/png");
        expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([ART_W, ART_H]);
      }
    }
  });
  it("в Telegram уходит альбом: обложка и таблица, подпись — у первого кадра, бот — строкой", async () => {
    on();
    const calls: [string, FormData][] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string, i: { body: FormData }) => { calls.push([u, i.body]); return new Response("{}"); }));
    expect(await socialTick({ ...data, articles: [withTable] }, NOON)).toHaveLength(1);
    expect(calls[0][0]).toMatch(/\/sendMediaGroup$/);
    const media = JSON.parse(String(calls[0][1].get("media")));
    expect(media).toHaveLength(2);
    expect(media[0].caption).toContain("Короткий ответ");
    expect(media[0].caption).toContain("t.me/shop_bot");
    expect(media[1].caption).toBeUndefined();
    expect((calls[0][1].get("p1") as Blob).size).toBeGreaterThan(5000);
  });
  it("один кадр — фото с подписью и кнопкой", async () => {
    on();
    const calls: [string, FormData][] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string, i: { body: FormData }) => { calls.push([u, i.body]); return new Response("{}"); }));
    expect(await socialTick({ ...data, articles: [article("Что взять в дорогу")] }, NOON)).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toMatch(/\/sendPhoto$/);
    expect(calls[0][1].get("caption")).toContain("Короткий ответ");
    expect(calls[0][1].get("reply_markup")).toContain("t.me/shop_bot");
    expect((calls[0][1].get("photo") as Blob).size).toBeGreaterThan(5000);
  });
  it("картинку не приняли — уходит текст; связь оборвалась — второй раз сразу не шлём", async () => {
    on();
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => { urls.push(u.split("/").at(-1)!); return new Response("{}", { status: u.endsWith("sendMediaGroup") ? 400 : 200 }); }));
    expect(await socialTick({ ...data, articles: [withTable] }, NOON)).toHaveLength(1);
    expect(urls).toEqual(["sendMediaGroup", "sendMessage"]);
    on();
    const down = vi.fn(async () => { throw new Error("нет связи"); });
    vi.stubGlobal("fetch", down);
    expect(await socialTick(data, NOON)).toEqual([]);
    expect(down).toHaveBeenCalledTimes(1);
  });
  it("ВКонтакте: кадры прикреплены файлом GIF, потерянный файл — повтор; файл не принят — пост ждёт, текстом не уходит", async () => {
    const posts: string[] = [];
    let gif: Uint8Array = new Uint8Array(), tries = 0;
    const net = (ok: boolean) => vi.fn(async (u: string, i: { body: FormData | URLSearchParams }) => {
      if (u.endsWith("docs.getWallUploadServer")) return Response.json(ok ? { response: { upload_url: "https://pu.vk.com/c1/upload_doc.php" } } : { error: { error_code: 15, error_msg: "нет прав" } });
      if (u.includes("upload_doc.php")) { gif = new Uint8Array(await ((i.body as FormData).get("file") as Blob).arrayBuffer()); return Response.json(++tries < 3 ? { error: "no_file_no_tmp_dir" } : { file: "f" }); }
      if (u.endsWith("docs.save")) return Response.json({ response: { type: "doc", doc: { id: 7, owner_id: -123 } } });
      posts.push(String((i.body as URLSearchParams).get("attachments")));
      return Response.json({ response: { post_id: 1 } });
    });
    for (const ok of [true, false]) {
      on();
      vi.stubEnv("TELEGRAM_CHANNEL", ""); vi.stubEnv("VK_GROUP_ID", "123"); vi.stubEnv("VK_TOKEN", "t");
      vi.stubGlobal("fetch", net(ok));
      expect(await socialTick({ ...data, articles: [withTable] }, NOON)).toHaveLength(ok ? 1 : 0);
    }
    expect(new TextDecoder("latin1").decode(gif.slice(0, 6))).toBe("GIF89a");
    expect((await sharp(gif).metadata()).pages).toBe(8);
    expect(posts).toEqual(["doc-123_7"]);
    expect(tries).toBe(3);
  });
});
