import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogChangesSchema, CatalogSchema } from "@/lib/tires-sync/schemas";

const m = vi.hoisted(() => ({ catalog: vi.fn(), catalogChanges: vi.fn(), notify: vi.fn(async () => true) }));
vi.mock("@/lib/tires-sync/client", () => ({ ts: { catalog: m.catalog, catalogChanges: m.catalogChanges, points: vi.fn(async () => []) }, TsApiError: class extends Error {} }));
vi.mock("@/lib/notify", () => ({ notify: m.notify, notifyConfigured: () => true }));

const tire = (id: string, over: Record<string, unknown> = {}) => ({
  id, article: id, brand: "Ikon Tyres", model: "Autograph Ice 9", title: "", supplierName: "", width: 205, profile: 55, diameter: 16,
  loadIndex: "94", speedIndex: "T", season: "winter", studded: true, runflat: false, xl: false, carType: "", country: "",
  dotYear: null, homologation: "", images: [], rev: 1, updatedAt: "2026-12-25T10:00:00Z",
  offer: { id, available: true, price: 7000, price4: 28000, totalQty: 6, stock: [{ kind: "supplier", qty: 6 }] },
  ...over,
});
const ids = (r: { success: boolean; data?: { items: { id: string }[]; skipped?: string[] } }) => r.data?.items.map((x) => x.id);

describe("ответ каталога с непонятной позицией", () => {
  it("пропускаем только её, остальные принимаем", () => {
    const r = CatalogSchema.safeParse({ items: [tire("1"), tire("2", { width: 31 })], nextCursor: null, rev: 5 });
    expect(ids(r)).toEqual(["1"]);
    expect(r.data?.skipped).toEqual(["2"]);
    expect(CatalogChangesSchema.safeParse({ items: [tire("1"), null], removed: [], nextCursor: null, rev: 5 }).data?.skipped).toEqual(["?"]);
  });
  it("не разобрали ни одной — это ошибка формата, каталог не трогаем", () => {
    const r = CatalogSchema.safeParse({ items: [tire("1", { width: "двести" })], nextCursor: null, rev: 5 });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["items", 0, "width"]);
  });
  it("пустая страница — не ошибка", () => expect(CatalogSchema.safeParse({ items: [], nextCursor: null, rev: 5 }).success).toBe(true));
});

describe("загрузка каталога", () => {
  let dir = "";
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "sync-"));
    vi.stubEnv("SHINTEKA_DATA_DIR", dir);
    vi.resetModules();
    m.catalog.mockReset(); m.catalogChanges.mockReset(); m.notify.mockClear();
  });
  const file = () => JSON.parse(readFileSync(path.join(dir, "ts-catalog.json"), "utf8"));

  it("по страницам: rev — с первой страницы, чтобы дельта вернула изменённое во время загрузки", async () => {
    m.catalog.mockResolvedValueOnce({ items: [tire("1")], nextCursor: "c", rev: 10 }).mockResolvedValueOnce({ items: [tire("2")], nextCursor: null, rev: 12 });
    const { fullSync } = await import("@/lib/sync/catalog");
    expect((await fullSync()).total).toBe(2);
    expect(file().rev).toBe(10);
  });
  it("каталог сократился больше чем вдвое — принимаем и сообщаем владельцу", async () => {
    const many = Array.from({ length: 120 }, (_, i) => tire(String(i)));
    m.catalog.mockResolvedValueOnce({ items: many, nextCursor: null, rev: 1 }).mockResolvedValueOnce({ items: many.slice(0, 50), nextCursor: null, rev: 2 });
    const { fullSync } = await import("@/lib/sync/catalog");
    await fullSync();
    expect(m.notify).not.toHaveBeenCalled();
    await fullSync();
    expect(m.notify).toHaveBeenCalledTimes(1);
    expect(Object.keys(file().items)).toHaveLength(50);
  });
  it("позиция в дельте стала непонятной — снимаем её с сайта, а не держим старую цену", async () => {
    m.catalog.mockResolvedValueOnce({ items: [tire("1"), tire("2")], nextCursor: null, rev: 1 });
    m.catalogChanges.mockResolvedValueOnce({ items: [], removed: [], skipped: ["2"], nextCursor: null, rev: 2 });
    const { fullSync, deltaSync } = await import("@/lib/sync/catalog");
    await fullSync();
    await deltaSync();
    expect(Object.keys(file().items)).toEqual(["1"]);
    expect(file().rev).toBe(2);
  });
  it("обмен не проходит дольше двух часов — одно сообщение; заработал — счётчик снят", async () => {
    const { trackSync } = await import("@/lib/sync/freshness");
    const t0 = Date.parse("2026-12-25T07:00:00Z"); // 10:00 МСК
    const send = vi.fn(async () => true);
    for (let i = 0; i <= 12; i++) await trackSync(false, t0 + i * 15 * 60_000, send);
    expect(send).toHaveBeenCalledTimes(1);
    await trackSync(true, t0 + 4 * 3600e3, send);
    await trackSync(false, t0 + 5 * 3600e3, send);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
