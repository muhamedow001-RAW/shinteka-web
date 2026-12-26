import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Article } from "@/lib/content";
import { SEED_DELIVERY } from "@/lib/delivery";
import { SEED_PRICES } from "@/lib/prices";
import { dzenFeed, freshTires, nextPost, offSeason, partnersPost, postBody, postText, postTime, pricePosts, risky, seriesTick, sizePost, socialChannels, socialQueue, socialTick, type Post, type Posted, type SocialData } from "@/lib/social";
import type { Tire } from "@/lib/types";

const art = (slug: string, h1: string, at: string, p: Partial<Article> = {}): Article => ({
  slug, h1, title: h1, description: "Описание", section: "blog", answer: "Короткий ответ.", keywords: [], relatedLinks: [], status: "published", checks: [], author: "agent", createdAt: at, publishedAt: at, reviewNote: "",
  blocks: [{ type: "h2", text: "Шаги" }, { type: "ol", items: ["Первый", "Второй", "Третий", "Четвёртый"] }, { type: "table", caption: "Цены", head: ["Диаметр", "За 4"], rows: [["R16", "3 600 ₽"]] }], ...p,
});
const LIST = [art("staraya", "Как хранить шины", "2026-12-01T10:00:00Z"), art("novaya", "Давление в шинах", "2026-12-20T10:00:00Z"), art("letnyaya", "Когда покупать летнюю резину", "2026-12-22T10:00:00Z"), art("chernovik", "Черновик", "2026-12-23T10:00:00Z", { status: "draft" })];
const NOON = new Date("2026-12-23T09:00:00Z"); // 12:00 МСК
const SIZE = { slug: "205-55-r16", width: 205, profile: 55, diameter: 16 };

const tire = (id: string, brand: string, model: string, price: number, p: Partial<Tire> = {}): Tire => ({
  id, slug: id, brand, brandSlug: brand.toLowerCase(), model, width: 205, profile: 55, diameter: 16, loadIndex: "94", speedIndex: "T", season: "winter", studded: true, runflat: false, dotYear: 0, price, euGrip: "C", euNoise: 70, country: "", stock: [{ pointId: "supplier", qty: 12, readyDate: "" }], ...p,
} as Tire);
const TIRES = [tire("1", "Pirelli", "Ice Zero", 9000), tire("2", "Ikon", "Autograph Ice 9", 8000), tire("3", "Gislaved", "Nord Frost", 6000), tire("4", "Ikon", "Autograph Snow 3", 7000, { studded: false }), tire("5", "Gislaved", "Nord Frost", 6500)];
const data = (p: Partial<SocialData> = {}): SocialData => ({ articles: LIST, tires: TIRES, prices: SEED_PRICES, zones: SEED_DELIVERY.zones, points: [{ name: "Юнона", hours: "Ежедневно 9:00–20:00" }], phone: "+7 (000) 000-00-00", ...p });

describe("статьи в канале", () => {
  it("по сезону", () => {
    expect(offSeason({ h1: "Когда менять зимние шины на летние" }, NOON)).toBe(true);
    expect(offSeason({ h1: "Когда менять зимние шины на летние" }, new Date("2027-03-10T09:00:00Z"))).toBe(false);
    expect(offSeason({ h1: "Как отличить зимнюю резину от летней" }, NOON)).toBe(false);
    expect(offSeason({ h1: "Как тормозить на льду" }, new Date("2026-07-01T09:00:00Z"))).toBe(true);
  });
  it("ответ и шаги первого раздела целиком, частности — нет", () => {
    expect(postText(LIST[0])).toBe("Как хранить шины\n\nКороткий ответ.\n\nШаги\n1. Первый\n2. Второй\n3. Третий\n4. Четвёртый");
    const deep = art("d", "SUV", "2026-12-01T10:00:00Z", { blocks: [{ type: "h2", text: "Что это" }, { type: "p", text: "…" }, { type: "h2", text: "Отличия одной модели" }, { type: "ul", items: ["Частность", "Ещё одна"] }] });
    expect(postText(deep)).toBe("SUV\n\nКороткий ответ.");
  });
});

describe("посты с ценами — сведения об ассортименте, а не реклама", () => {
  it("размер: все модели одинаковыми строками, цена за шину и комплект, дата, без повторов модели", () => {
    const t = sizePost(data(), SIZE, NOON)!.text;
    expect(t).toMatch(/С шипами\n• Gislaved Nord Frost: 6\s000 ₽, комплект 24\s000 ₽\n• Ikon Autograph Ice 9: .*\n• Pirelli Ice Zero: /);
    expect(t).toMatch(/Без шипов\n• Ikon Autograph Snow 3: /);
    expect(t.match(/Nord Frost/g)).toHaveLength(1);
    expect(t).toContain("на 23 декабря 2026. ");
    expect(t).toMatch(/четырёх колёс R16: 3\s600 ₽/);
    expect(risky(t)).toBe(false);
  });
  it("мало моделей, один бренд, нет комплекта, не тот сезон — поста нет", () => {
    expect(sizePost(data({ tires: TIRES.slice(0, 3) }), SIZE, NOON)).toBeNull();
    expect(sizePost(data({ tires: ["a", "b", "c", "d"].map((m) => tire(m, "Ikon", `Model ${m}`, 5000)) }), SIZE, NOON)).toBeNull();
    expect(sizePost(data({ tires: TIRES.map((t) => ({ ...t, stock: [{ pointId: "supplier", qty: 2, readyDate: "" }] })) }), SIZE, NOON)).toBeNull();
    expect(sizePost(data(), SIZE, new Date("2027-05-10T09:00:00Z"))).toBeNull();
  });
  it("прайсы: полные списки, без призывов", () => {
    const list = pricePosts(data(), NOON);
    expect(list.map((p) => p.id)).toEqual(["price:mount", "price:rims", "price:puncture", "price:delivery"]);
    for (const p of list) { expect(risky(p.text)).toBe(false); expect(p.text).toMatch(/₽/); expect(p.text.length).toBeLessThan(4000); }
    expect(list[0].text).toMatch(/• R16: 3\s600 ₽ \/ 4\s600 ₽/);
  });
  it("каталога нет или обмен стоит больше двух суток — цены не публикуем", () => {
    const now = NOON.getTime();
    expect(freshTires(TIRES, "2026-12-23T08:00:00Z", now)).toHaveLength(5);
    expect(freshTires(TIRES, "2026-12-20T08:00:00Z", now)).toEqual([]);
    expect(freshTires(TIRES, null, now)).toEqual([]);
    expect(freshTires(null, "2026-12-23T08:00:00Z", now)).toEqual([]);
    expect(sizePost(data({ tires: [] }), SIZE, NOON)).toBeNull();
  });
  it("слова рекламы ловятся, обычные — нет", () => {
    for (const x of ["Лучшие цены в городе", "Успейте до пятницы", "Звоните сейчас", "Самая надёжная шина", "Выгодное предложение", "Покупайте у нас"]) expect(risky(x)).toBe(true);
    for (const x of ["Цены за шину на 23 декабря", "Оплата при получении", "Лучше проверить давление утром"]) expect(risky(x)).toBe(false);
  });
});

describe("очередь", () => {
  it("через один: материал и цены; без повторов статей", () => {
    const five = ["1", "2", "3", "4", "5"].map((n) => art(`s${n}`, `Вопрос ${n}`, `2026-12-0${n}T10:00:00Z`));
    const q = socialQueue(data({ articles: five }), [], "telegram", NOON, 8).map((p) => p.id);
    expect(q[0]).toBe("s5");
    expect(q[1]).toBe("size:205-55-r16");
    expect(q[2]).toBe("s1");
    expect(q[3]).toBe("price:mount"); // другого размера нет — прайс
    expect(new Set(q).size).toBe(q.length);
  });
  it("тот же размер — не раньше чем через 45 дней", () => {
    const at = (d: string): Posted[] => [{ slug: "novaya", channel: "telegram", at: d }, { slug: "size:205-55-r16", channel: "telegram", at: d }, { slug: "staraya", channel: "telegram", at: d }];
    expect(nextPost(data(), at("2026-12-10T09:00:00Z"), "telegram", NOON)?.id).toBe("price:mount");
    expect(nextPost(data(), at("2026-11-01T09:00:00Z"), "telegram", NOON)?.id).toBe("size:205-55-r16");
  });
  it("статьи об одном бренде и не по сезону не ставим", () => {
    const d = data({ articles: [art("p", "Pirelli — кто производитель?", "2026-12-21T10:00:00Z"), ...LIST] });
    expect(socialQueue(d, [], "telegram", NOON, 20).map((p) => p.id).filter((x) => !x.includes(":"))).toEqual(["novaya", "staraya"]);
  });
  it("один пост в день, не ночью", () => {
    expect(postTime([], "telegram", NOON)).toBe(true);
    expect(postTime([], "telegram", new Date("2026-12-23T01:00:00Z"))).toBe(false);
    expect(postTime([{ slug: "x", channel: "telegram", at: "2026-12-23T07:30:00Z" }], "telegram", NOON)).toBe(false);
    expect(postTime([{ slug: "x", channel: "telegram", at: "2026-12-23T07:30:00Z" }], "max", NOON)).toBe(true);
  });
});

describe("ссылки и лента Дзена", () => {
  afterEach(() => vi.unstubAllEnvs());
  const p: Post = { id: "a", title: "T", text: "Текст", path: "/blog/staraya/" };
  it("до запуска сайта — без ссылок, после — кнопка", () => {
    vi.stubEnv("VK_GROUP_ID", "123");
    for (const c of ["telegram", "max", "vk"] as const) expect(JSON.stringify(postBody(c, p))).not.toContain("http");
    expect(postBody("vk", p)).toMatchObject({ owner_id: "-123", from_group: "1", message: "Текст" });
    vi.stubEnv("SOCIAL_LINKS", "1");
    expect(JSON.stringify(postBody("telegram", p))).toContain("/blog/staraya/?utm_source=telegram");
  });
  it("лента: полный текст, noindex, ссылка на сайт без меток, спецсимволы экранированы", () => {
    const x = dzenFeed([art("a", "Шины <R16> & диски", "2026-12-01T10:00:00Z")], "https://shinteka.ru");
    expect(x).toContain("<title>Шины &lt;R16&gt; &amp; диски</title>");
    expect(x).toContain("<category>noindex</category>");
    expect(x).toContain("<li>R16: 3 600 ₽</li>");
    expect(x).toContain("<link>https://shinteka.ru/blog/a/</link>");
    expect(x).not.toContain("utm_");
  });
});

describe("отправка", () => {
  let dir = "";
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "social-"));
    for (const [k, v] of Object.entries({ SHINTEKA_DATA_DIR: dir, SOCIAL: "", TELEGRAM_CHANNEL: "", TELEGRAM_BOT_TOKEN: "t", MAX_CHANNEL_ID: "", MAX_BOT_TOKEN: "", VK_GROUP_ID: "", VK_TOKEN: "" })) vi.stubEnv(k, v);
  });
  afterEach(() => vi.unstubAllEnvs());
  it("ВКонтакте — только с номером группы и ключом", () => {
    vi.stubEnv("SOCIAL", "1");
    vi.stubEnv("VK_GROUP_ID", "123");
    expect(socialChannels()).toEqual([]);
    vi.stubEnv("VK_TOKEN", "t");
    expect(socialChannels()).toEqual(["vk"]);
  });
  it("выключено, пока владелец не включил", async () => {
    const post = vi.fn(async () => true);
    vi.stubEnv("TELEGRAM_CHANNEL", "@test");
    expect(socialChannels()).toEqual([]);
    await socialTick(data(), NOON, post);
    expect(post).not.toHaveBeenCalled();
  });
  it("успех записывается, неудача — нет; повреждённый журнал не приводит к повтору", async () => {
    vi.stubEnv("SOCIAL", "1");
    vi.stubEnv("TELEGRAM_CHANNEL", "@test");
    expect(await socialTick(data(), NOON, async () => false)).toEqual([]);
    expect(await socialTick(data(), NOON, async () => true)).toHaveLength(1);
    expect(await socialTick(data(), NOON, async () => true)).toEqual([]);
    expect(JSON.parse(readFileSync(path.join(dir, "social.json"), "utf8"))[0].slug).toBe("novaya");
    writeFileSync(path.join(dir, "social.json"), "{");
    const post = vi.fn(async () => true);
    await expect(socialTick(data(), NOON, post)).rejects.toThrow();
    expect(post).not.toHaveBeenCalled();
  });
});

describe("пост партнёрам на 500 подписчиков", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("ждёт и подписчиков, и готовности бота; выходит один раз; очередь дальше не сбивается", () => {
    const next = (n: number | undefined, posted: Posted[] = []) => nextPost(data({ subscribers: n }), posted, "telegram", NOON)?.id;
    expect(next(900)).toBe("novaya");
    vi.stubEnv("BOT_PARTNERS", "1");
    expect(next(499)).toBe("novaya");
    expect(next(undefined)).toBe("novaya");
    expect(next(500)).toBe("partners");
    const done: Posted[] = [{ slug: "partners", channel: "telegram", at: "2026-12-22T09:00:00Z" }];
    expect(next(501, done)).toBe("novaya");
  });
  it("без слов рекламы, влезает в подпись, кнопка ведёт к заявке", () => {
    const p = partnersPost();
    expect(risky(p.text)).toBe(false);
    expect(p.text.length).toBeLessThanOrEqual(1024);
    expect(p.text).toMatch(/820–1\s650\s₽/);
    vi.stubEnv("TELEGRAM_SHOP_BOT_NAME", "panel_bot");
    expect(JSON.stringify(postBody("telegram", p))).toContain("https://t.me/panel_bot?start=partner");
  });
});

describe("серия постов в новой группе", () => {
  let dir = "";
  const read = () => JSON.parse(readFileSync(path.join(dir, "social-series.json"), "utf8"));
  const start = (p = {}) => writeFileSync(path.join(dir, "social-series.json"), JSON.stringify({ channel: "vk", until: "2026-12-27T02:00:00Z", max: 15, windowH: 12, gapMin: [27, 142], nextAt: "2026-12-23T09:00:00Z", ...p }));
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "series-"));
    for (const [k, v] of Object.entries({ SHINTEKA_DATA_DIR: dir, SOCIAL: "1", TELEGRAM_CHANNEL: "", MAX_CHANNEL_ID: "", VK_GROUP_ID: "1", VK_TOKEN: "t" })) vi.stubEnv(k, v);
  });
  afterEach(() => vi.unstubAllEnvs());
  const ok = async () => true;
  it("промежуток случайный от 27 до 142 минут, раньше срока не выходит, без повторов", async () => {
    start();
    expect((await seriesTick(data(), NOON, ok, () => 0))?.slug).toBe("novaya");
    expect(read().nextAt).toBe("2026-12-23T09:27:00.000Z");
    expect(await seriesTick(data(), new Date("2026-12-23T09:26:00Z"), ok)).toBeNull();
    expect((await seriesTick(data(), new Date("2026-12-23T09:27:00Z"), ok, () => 1))?.slug).toBe("staraya");
    expect(read().nextAt).toBe("2026-12-23T11:49:00.000Z");
    expect(await seriesTick(data(), new Date("2026-12-23T12:00:00Z"), ok)).toBeNull();
    expect(read().done).toBe("статьи кончились");
  });
  it("не больше max за windowH часов подряд и не позже срока; после сна — один пост, а не все сразу", async () => {
    start({ max: 1 });
    expect(await seriesTick(data(), new Date("2026-12-23T18:00:00Z"), ok)).not.toBeNull();
    expect(await seriesTick(data(), new Date("2026-12-24T05:59:00Z"), ok)).toBeNull();
    expect(await seriesTick(data(), new Date("2026-12-24T06:01:00Z"), ok)).not.toBeNull();
    start();
    expect(await seriesTick(data(), new Date("2026-12-27T02:00:00Z"), ok)).toBeNull();
    expect(read().done).toBe("время вышло");
  });
  it("у Telegram своя серия рядом с ВКонтакте; all — и не к сезону, и об одном бренде; посты без звука", async () => {
    for (const [k, v] of Object.entries({ TELEGRAM_CHANNEL: "@t", TELEGRAM_BOT_TOKEN: "t" })) vi.stubEnv(k, v);
    start();
    writeFileSync(path.join(dir, "social-series-telegram.json"), JSON.stringify({ channel: "telegram", until: "2026-12-27T02:00:00Z", max: 200, windowH: 12, gapMin: [0.7, 1.5], nextAt: "2026-12-23T09:00:00Z", all: true, silent: true }));
    const d = data(), extra = ["Как выбрать летние шины", "Viatti — кто производитель"].map((h1, i) => ({ ...d.articles[0], slug: `extra-${i}`, h1 }));
    const all = { ...d, articles: [...d.articles, ...extra] }, sent: boolean[] = [], slugs: string[] = [];
    for (let m = 0; m < 12; m += 2) { const r = await seriesTick(all, new Date(NOON.getTime() + m * 60_000), async (_c, p) => { sent.push(!!p.silent); return true; }, () => 1, "social-series-telegram.json"); if (r) slugs.push(r.slug); }
    expect(slugs).toEqual(expect.arrayContaining(["extra-0", "extra-1", "novaya", "staraya"]));
    expect(sent.every(Boolean)).toBe(true);
    expect((await seriesTick(all, NOON, ok))?.channel).toBe("vk");
    expect(postBody("telegram", { id: "a", title: "", text: "", path: "/", silent: true })).toMatchObject({ disable_notification: true });
  });
  it("проверка на рекламу: призыв ловит, совет читателю — нет", () => {
    for (const t of ["Звоните нам", "Шины выгодно", "Выгодные цены", "звоните сейчас"]) expect(risky(t), t).toBe(true);
    for (const t of ["Перед поездкой позвоните в экопункт", "когда выгоднее второй комплект дисков"]) expect(risky(t), t).toBe(false);
  });
  it("отказ ВКонтакте: в журнал не пишем, после пяти подряд пробуем раз в час", async () => {
    start({ fails: 4 });
    expect(await seriesTick(data(), NOON, async () => false)).toBeNull();
    expect(read()).toMatchObject({ fails: 5, nextAt: new Date(NOON.getTime() + 3600e3).toISOString() });
  });
});
