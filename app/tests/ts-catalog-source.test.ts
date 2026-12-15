import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { freshStore } from "./helpers";
import { mapOffer, pointIdMap, prettyCountry, sitePointToTs } from "@/lib/sync/map";
import type { TsPoint, TsTire } from "@/lib/tires-sync/types";

const pt = (id: number, name: string, slug = ""): TsPoint =>
  ({ id, name, address: "", hours: "", mapUrl: "", managerName: "", managerPhone: "", pickup: true, whereText: "", updatedAt: "", site: { slug, visible: true, lat: null, lng: null, phone: "", posts: 0, services: [], slotMinutes: 60 } }) as unknown as TsPoint;

const tire = (id: string, over: Partial<TsTire> = {}): TsTire =>
  ({
    id, article: id, brand: "Ikon Tyres", model: "Autograph Ice 9", title: "", supplierName: "", width: 205, profile: 55, diameter: 16,
    loadIndex: "94", speedIndex: "T", season: "winter", studded: true, runflat: false, xl: false, carType: "", country: "ФИНЛЯНДИЯ",
    dotYear: null, homologation: "", images: [], rev: 1, updatedAt: "",
    offer: { id, available: true, price: 7000, price4: 28000, totalQty: 6, stock: [{ kind: "supplier", qty: 4 }, { kind: "point", pointId: 3, qty: 2 }] },
    ...over,
  }) as unknown as TsTire;

describe("точки TS ↔ точки сайта", () => {
  const site = [{ id: "yunona", name: "Юнона" }, { id: "yanino", name: "Янино" }];
  it("пустой site.slug — сопоставляем по названию, иначе ts-<id>", () => {
    expect(pointIdMap([pt(1, "Юнона"), pt(3, "ЯНИНО"), pt(9, "Новая")], site)).toEqual({ 1: "yunona", 3: "yanino", 9: "ts-9" });
  });
  it("site.slug из TS важнее названия", () => {
    expect(pointIdMap([pt(1, "Юнона", "south")], site)).toEqual({ 1: "south" });
  });
  it("обратно: точка сайта → id TS (для заказа)", () => {
    expect(sitePointToTs([pt(1, "Юнона"), pt(3, "Янино")], "yanino", site)).toBe(3);
    expect(sitePointToTs([pt(1, "Юнона")], "rustaveli", site)).toBeUndefined();
  });
});

describe("лёгкогрузовые шины (C) из фида", () => {
  it("carType C → lightTruck, легковая — без признака, LT не продаём", () => {
    expect(mapOffer(tire("1", { carType: "C" }), { 3: "yanino" }, "2026-12-15")?.lightTruck).toBe(true);
    expect(mapOffer(tire("2"), { 3: "yanino" }, "2026-12-15")).not.toHaveProperty("lightTruck");
    expect(mapOffer(tire("3", { carType: "LT" }), { 3: "yanino" }, "2026-12-15")).toBeNull();
  });
});

describe("prettyCountry", () => {
  it("капс из фида → обычное написание", () => {
    expect(prettyCountry("ГЕРМАНИЯ")).toBe("Германия");
    expect(prettyCountry("южная корея")).toBe("Южная Корея");
    expect(prettyCountry("")).toBe("");
  });
});

describe("catalog() при CATALOG_SOURCE=ts", () => {
  let ctx: Awaited<ReturnType<typeof freshStore>>;
  beforeEach(async () => {
    process.env.CATALOG_SOURCE = "ts";
    ctx = await freshStore();
    mkdirSync(ctx.dataDir, { recursive: true });
  });
  afterEach(() => {
    delete process.env.CATALOG_SOURCE;
    ctx.cleanup();
  });
  const put = (name: string, data: unknown) => writeFileSync(path.join(ctx.dataDir, name), JSON.stringify(data));

  it("нет копии каталога — пусто, демо-шины не показываем", async () => {
    const { catalog } = await import("@/lib/catalog");
    expect(catalog()).toEqual([]);
  });

  it("читает копию TS: бренд к канону, остаток на точке по названию, страна по-русски", async () => {
    put("ts-catalog.json", { rev: 1, items: { a1: tire("a1"), a2: tire("a2", { offer: { id: "a2", available: false, price: 1, price4: 4, totalQty: 9, stock: [{ kind: "supplier", qty: 9 }] } as TsTire["offer"] }) } });
    put("ts-points.json", [pt(3, "Янино")]);
    put("points.json", [{ id: "yanino", slug: "yanino", name: "Янино" }]);
    const { catalog, brandsInStock, getTireById } = await import("@/lib/catalog");
    expect(catalog()).toHaveLength(1); // снятая с продажи позиция не показывается
    const t = getTireById("a1")!;
    expect(t.brandSlug).toBe("ikon");
    expect(t.country).toBe("Финляндия");
    expect(t.stock).toContainEqual(expect.objectContaining({ pointId: "yanino", qty: 2 }));
    expect(brandsInStock().map((b) => b.slug)).toEqual(["ikon"]);
  });

  it("файл обновился — каталог перечитывается без перезапуска", async () => {
    put("ts-catalog.json", { rev: 1, items: { a1: tire("a1") } });
    const { catalog } = await import("@/lib/catalog");
    expect(catalog()).toHaveLength(1);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 5000);
    put("ts-catalog.json", { rev: 2, items: { a1: tire("a1"), b1: tire("b1", { width: 225 }) } });
    const f = path.join(ctx.dataDir, "ts-catalog.json");
    const { utimesSync } = await import("node:fs");
    utimesSync(f, new Date(), new Date(Date.now() + 10_000));
    expect(catalog()).toHaveLength(2);
    vi.useRealTimers();
  });
});

describe("адреса и дубли из фида", () => {
  it("кириллица в модели → латиница в адресе", async () => {
    const { slugify } = await import("@/lib/sync/map");
    expect(slugify("Бизнес CW-2")).toBe("biznes-cw-2");
  });
  it("одна шина под двумя id — одна карточка, дешевле", async () => {
    const { mapCatalog } = await import("@/lib/sync/map");
    const a = tire("a1", { offer: { id: "a1", available: true, price: 7000, price4: 28000, totalQty: 4, stock: [{ kind: "supplier", qty: 4 }] } as TsTire["offer"] });
    const b = tire("b1", { offer: { id: "b1", available: true, price: 6900, price4: 27600, totalQty: 4, stock: [{ kind: "supplier", qty: 4 }] } as TsTire["offer"] });
    const list = mapCatalog([a, b, tire("c1", { width: 215 })], [], "2026-12-07");
    expect(list.map((t) => t.id)).toEqual(["b1", "c1"]);
  });
});
