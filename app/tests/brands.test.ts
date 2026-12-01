import { describe, expect, it } from "vitest";
import { brandSummary, normalizeBrandTexts } from "@/lib/brands";
import { CATALOG } from "@/lib/catalog";

describe("страница бренда", () => {
  it("сводка по бренду только из его шин", () => {
    const s = brandSummary(CATALOG, "ikon")!;
    const own = CATALOG.filter((t) => t.brandSlug === "ikon");
    expect(s.name).toBe("Ikon");
    expect(s.count).toBe(own.length);
    expect(s.min).toBe(Math.min(...own.map((t) => t.price)));
    expect(s.models.map((m) => m.model).sort()).toEqual([...new Set(own.map((t) => t.model))].sort());
    expect(s.seasons.winter + s.seasons.summer + s.seasons.allseason).toBe(own.length);
  });

  it("у модели — цена «от» и ссылка на самую дешёвую позицию", () => {
    const s = brandSummary(CATALOG, "cordiant")!;
    for (const m of s.models) {
      const own = CATALOG.filter((t) => t.brandSlug === "cordiant" && t.model === m.model);
      const cheapest = own.reduce((a, b) => (b.price < a.price ? b : a));
      expect(m.min).toBe(cheapest.price);
      expect(m.cheapest).toBe(cheapest.slug);
    }
  });

  it("зимние модели идут первыми", () => {
    const s = brandSummary(CATALOG, "ikon")!;
    const firstSummer = s.models.findIndex((m) => m.season !== "winter");
    expect(s.models.slice(firstSummer).every((m) => m.season !== "winter")).toBe(true);
  });

  it("неизвестный бренд — нет страницы", () => {
    expect(brandSummary(CATALOG, "nope")).toBeNull();
  });

  it("описания: только известные бренды, пустые убираются, длина ограничена", () => {
    const out = normalizeBrandTexts({ ikon: { tagline: "  Шины  для  севера ", about: "x".repeat(4000) }, evil: { tagline: "a", about: "b" }, kumho: { tagline: "", about: "" } }, ["ikon", "kumho"])!;
    expect(Object.keys(out)).toEqual(["ikon"]);
    expect(out.ikon.tagline).toBe("Шины для севера");
    expect(out.ikon.about.length).toBe(3000);
    expect(normalizeBrandTexts([], ["ikon"])).toBeNull();
  });
});
