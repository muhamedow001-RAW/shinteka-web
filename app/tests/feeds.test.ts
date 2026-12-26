import { describe, expect, it } from "vitest";
import { readLimited } from "@/lib/body";
import { catalog, totalQty } from "@/lib/catalog";
import { mskIso, rssFeed, xml, yandexFeed } from "@/lib/feeds";
import { changedPaths, INDEXNOW_KEY } from "@/lib/indexnow";
import { normalizeIntegrations, profileName } from "@/lib/integrations";
import { isPrivatePath } from "@/lib/private-path";
import { existsSync, readFileSync } from "node:fs";

describe("товарный фид Яндекса", () => {
  const now = new Date("2026-12-23T00:00:00Z");
  const out = yandexFeed(catalog(), "https://shinteka.ru", "Шинтека", now);
  it("в фиде — ровно то, что можно купить, цены те же, id не повторяются", () => {
    const live = catalog().filter((t) => totalQty(t) > 0);
    const ids = [...out.matchAll(/<offer id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(live.length);
    expect(new Set(ids).size).toBe(ids.length);
    expect(out).toContain(`<price>${live[0].price}</price>`);
    expect(out).toContain(`https://shinteka.ru/shina/${live[0].slug}/`);
    expect(out).toContain('date="2026-12-23T03:00:00+03:00"');
  });
  it("самовывоз: со склада 1–2 дня, есть на точке — сегодня, бесплатно", () => {
    const t = catalog()[0];
    const feed = (pointId: string) => yandexFeed([{ ...t, stock: [{ pointId, qty: 8, readyDate: "" }] }], "https://shinteka.ru", "Шинтека", now);
    expect(feed("supplier")).toContain('<pickup-options><option cost="0" days="1-2"/></pickup-options>');
    expect(feed("yunona")).toContain('<pickup-options><option cost="0" days="0"/></pickup-options>');
  });
  it("данные из фида поставщика не ломают XML", () => {
    const t = { ...catalog()[0], model: `A&B <script>"'\u0001`, image: "https://x.ru/a.jpg?a=1&b=2" };
    const o = yandexFeed([t], "https://shinteka.ru", "Ш & Ко", now);
    expect(o).not.toContain("<script>");
    expect(o).not.toContain("\u0001");
    expect(o).toContain("A&amp;B &lt;script&gt;");
    expect(o).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
  });
  it("товара нет — предложения нет", () => {
    expect(yandexFeed([{ ...catalog()[0], stock: [] }], "https://shinteka.ru", "Ш", now)).not.toContain("<offer ");
  });
  it("xml, дата, RSS", () => {
    expect(xml(`<a b="1">`)).toBe("&lt;a b=&quot;1&quot;&gt;");
    expect(mskIso(new Date("2026-12-31T22:00:00Z"))).toBe("2027-01-01T01:00:00+03:00");
    expect(rssFeed([{ title: "А & Б", url: "https://s.ru/x/", description: "d", at: "2026-12-01" }], "https://s.ru")).toContain("<title>А &amp; Б</title>");
  });
});

describe("IndexNow", () => {
  it("сообщаем только о новых, изменённых и удалённых адресах", () => {
    expect(changedPaths({ "/a/": "1", "/b/": "1", "/c/": "1" }, { "/a/": "1", "/b/": "2", "/d/": "1" }).sort()).toEqual(["/b/", "/c/", "/d/"]);
    expect(changedPaths({ "/a/": "1" }, { "/a/": "1" })).toEqual([]);
  });
  it("файл ключа лежит на сайте и совпадает", () => {
    const f = `public/${INDEXNOW_KEY}.txt`;
    expect(existsSync(f) && readFileSync(f, "utf8")).toBe(INDEXNOW_KEY);
  });
});

describe("ссылки на свои страницы", () => {
  it("только https и только площадки из списка", () => {
    expect(profileName("https://yandex.ru/maps/org/1")).toBe("Яндекс Карты");
    expect(profileName("https://spb.zoon.ru/x")).toBe("Zoon");
    for (const u of ["http://vk.com/x", "javascript:alert(1)", "https://evilvk.com/", "https://vk.com.evil.ru/", "https://vk.com@evil.ru/", "x"]) expect(profileName(u)).toBeNull();
  });
  it("форма: разбирает строки, чужой адрес — ошибка", () => {
    expect(normalizeIntegrations({ profiles: "https://vk.com/a\n https://vk.com/a \nhttps://2gis.ru/spb/firm/1" }).data.profiles).toEqual(["https://vk.com/a", "https://2gis.ru/spb/firm/1"]);
    expect(normalizeIntegrations({ profiles: "https://evil.ru/" }).errors.profiles).toBeTruthy();
    expect(normalizeIntegrations({}).data.profiles).toEqual([]);
  });
});

describe("предел тела запроса и личные страницы", () => {
  const body = (n: number) => new ReadableStream<Uint8Array>({ start(c) { for (let i = 0; i < n; i++) c.enqueue(new Uint8Array(1000)); c.close(); } });
  const req = (n: number) => new Request("http://x/", { method: "POST", body: body(n), duplex: "half" } as RequestInit);
  it("обрывает большое тело без Content-Length", async () => {
    expect(await readLimited(req(50), 10_000)).toBeNull();
    expect(await readLimited(req(5), 10_000)).toHaveLength(5000);
    expect(await readLimited(new Request("http://x/", { method: "POST" }), 10)).toBe("");
  });
  it("адрес заказа не уходит в счётчики", () => {
    expect([isPrivatePath("/zakaz/W1/abc/"), isPrivatePath("/zakaz"), isPrivatePath("/shiny/"), isPrivatePath("/zakazat/")]).toEqual([true, true, false, false]);
  });
});
