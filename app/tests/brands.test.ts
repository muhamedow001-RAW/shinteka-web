import { describe, expect, it } from "vitest";
import { brandSummary, normalizeBrandTexts } from "@/lib/brands";
import { catalog } from "@/lib/catalog";

describe("страница бренда", () => {
  it("сводка по бренду только из его шин", () => {
    const s = brandSummary(catalog(), "ikon")!;
    const own = catalog().filter((t) => t.brandSlug === "ikon");
    expect(s.name).toBe("Ikon");
    expect(s.count).toBe(own.length);
    expect(s.min).toBe(Math.min(...own.map((t) => t.price)));
    expect(s.models.map((m) => m.model).sort()).toEqual([...new Set(own.map((t) => t.model))].sort());
    expect(s.seasons.winter + s.seasons.summer + s.seasons.allseason).toBe(own.length);
  });

  it("у модели — цена «от» и ссылка на самую дешёвую позицию", () => {
    const s = brandSummary(catalog(), "cordiant")!;
    for (const m of s.models) {
      const own = catalog().filter((t) => t.brandSlug === "cordiant" && t.model === m.model);
      const cheapest = own.reduce((a, b) => (b.price < a.price ? b : a));
      expect(m.min).toBe(cheapest.price);
      expect(m.cheapest).toBe(cheapest.slug);
    }
  });

  it("зимние модели идут первыми", () => {
    const s = brandSummary(catalog(), "ikon")!;
    const firstSummer = s.models.findIndex((m) => m.season !== "winter");
    expect(s.models.slice(firstSummer).every((m) => m.season !== "winter")).toBe(true);
  });

  it("неизвестный бренд — нет страницы", () => {
    expect(brandSummary(catalog(), "nope")).toBeNull();
  });

  it("описания: только известные бренды, пустые убираются, длина ограничена", () => {
    const out = normalizeBrandTexts({ ikon: { tagline: "  Шины  для  севера ", about: "x".repeat(4000) }, evil: { tagline: "a", about: "b" }, kumho: { tagline: "", about: "" } }, ["ikon", "kumho"])!;
    expect(Object.keys(out)).toEqual(["ikon"]);
    expect(out.ikon.tagline).toBe("Шины для севера");
    expect(out.ikon.about.length).toBe(3000);
    expect(normalizeBrandTexts([], ["ikon"])).toBeNull();
  });
});

describe("описания всех брендов рынка", async () => {
  const { SEED_BRANDS, brandKey } = await import("@/lib/brands");
  it("много брендов, у каждого слоган и текст без запрещённых слов", () => {
    expect(Object.keys(SEED_BRANDS).length).toBeGreaterThanOrEqual(40);
    for (const [k, t] of Object.entries(SEED_BRANDS)) {
      expect(t.tagline.length, k).toBeGreaterThan(10);
      expect(t.about.length, k).toBeGreaterThan(40);
      expect(`${t.tagline} ${t.about}`, k).not.toMatch(/лучш|№\s?1|самы[йе]\s+(надёжн|качествен)|проверить|%/i);
    }
  });
  it("имя бренда из фида находит описание", () => {
    expect(brandKey("nokian-tyres", SEED_BRANDS)).toBe("nokian");
    expect(brandKey("кама", SEED_BRANDS)).toBe("kama");
    expect(brandKey("ikon-tyres", SEED_BRANDS)).toBe("ikon");
    expect(brandKey("michelin", SEED_BRANDS)).toBe("michelin");
  });
});
