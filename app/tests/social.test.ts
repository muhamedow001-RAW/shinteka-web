import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Article } from "@/lib/content";
import { dzenFeed, offSeason, pickNext, postText, socialChannels, socialTick, type Posted } from "@/lib/social";

const art = (slug: string, h1: string, at: string, p: Partial<Article> = {}): Article => ({
  slug, h1, title: h1, description: "Описание", section: "blog", answer: "Короткий ответ.", keywords: [], relatedLinks: [], status: "published", checks: [], author: "agent", createdAt: at, publishedAt: at, reviewNote: "",
  blocks: [{ type: "h2", text: "Шаги" }, { type: "ol", items: ["Первый", "Второй", "Третий", "Четвёртый"] }, { type: "table", caption: "Цены", head: ["Диаметр", "За 4"], rows: [["R16", "3 600 ₽"]] }], ...p,
});
const LIST = [art("staraya", "Как хранить шины", "2026-12-01T10:00:00Z"), art("novaya", "Давление в шинах", "2026-12-20T10:00:00Z"), art("letnyaya", "Когда покупать летнюю резину", "2026-12-22T10:00:00Z"), art("chernovik", "Черновик", "2026-12-23T10:00:00Z", { status: "draft" })];
const NOON = new Date("2026-12-23T09:00:00Z"); // 12:00 МСК

describe("что публиковать в канале", () => {
  it("самое свежее, не черновик и по сезону", () => {
    expect(pickNext(LIST, [], "telegram", NOON)?.slug).toBe("novaya");
    expect(offSeason({ h1: "Когда менять зимние шины на летние" }, NOON)).toBe(false);
    expect(offSeason({ h1: "Как тормозить на льду" }, new Date("2026-07-01T09:00:00Z"))).toBe(true);
  });
  it("один пост в день на канал, без повторов, не ночью", () => {
    const p: Posted[] = [{ slug: "novaya", channel: "telegram", at: "2026-12-22T09:00:00Z" }];
    expect(pickNext(LIST, p, "telegram", NOON)?.slug).toBe("staraya");
    expect(pickNext(LIST, p, "max", NOON)?.slug).toBe("novaya");
    expect(pickNext(LIST, [{ slug: "x", channel: "telegram", at: "2026-12-23T07:30:00Z" }], "telegram", NOON)).toBeNull();
    expect(pickNext(LIST, [], "telegram", new Date("2026-12-23T01:00:00Z"))).toBeNull();
  });
});

describe("пост и лента Дзена", () => {
  it("пост полезен сам: ответ и три пункта, без разметки", () => {
    const t = postText(LIST[0]);
    expect(t).toBe("Как хранить шины\n\nКороткий ответ.\n\n• Первый\n• Второй\n• Третий");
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
  beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "social-")); vi.stubEnv("SHINTEKA_DATA_DIR", dir); });
  afterEach(() => vi.unstubAllEnvs());
  it("выключено, пока владелец не включил", async () => {
    const post = vi.fn(async () => true);
    expect(socialChannels()).toEqual([]);
    await socialTick(LIST, NOON, post);
    expect(post).not.toHaveBeenCalled();
  });
  it("успех записывается, неудача — нет; повреждённый журнал не приводит к повтору", async () => {
    for (const [k, v] of Object.entries({ SOCIAL: "1", TELEGRAM_CHANNEL: "@test", TELEGRAM_BOT_TOKEN: "t", MAX_CHANNEL_ID: "", MAX_BOT_TOKEN: "" })) vi.stubEnv(k, v);
    expect(await socialTick(LIST, NOON, async () => false)).toEqual([]);
    expect(await socialTick(LIST, NOON, async () => true)).toHaveLength(1);
    expect(await socialTick(LIST, NOON, async () => true)).toEqual([]);
    expect(JSON.parse(readFileSync(path.join(dir, "social.json"), "utf8"))[0].slug).toBe("novaya");
    writeFileSync(path.join(dir, "social.json"), "{");
    const post = vi.fn(async () => true);
    await expect(socialTick(LIST, NOON, post)).rejects.toThrow();
    expect(post).not.toHaveBeenCalled();
  });
});
