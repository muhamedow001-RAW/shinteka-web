import { describe, expect, it } from "vitest";
import { brandModels, findModel, lineName, lineOf, modelSlug } from "@/lib/models";
import type { Tire } from "@/lib/types";

const tire = (p: Partial<Tire>): Tire => ({
  id: "1", slug: "s1", brand: "Ikon Tyres", brandSlug: "ikon", model: "Ikon Autograph Ice 9", width: 205, profile: 55, diameter: 16,
  loadIndex: "94", speedIndex: "T", season: "winter", studded: true, runflat: false, dotYear: 0, price: 9000,
  euGrip: "C", euNoise: 70, country: "", stock: [], ...p,
});

describe("страницы моделей", () => {
  it("SUV и FR SUV — та же линейка", () => {
    expect(lineOf("Ikon Autograph Ice 9 SUV")).toBe("Ikon Autograph Ice 9");
    expect(lineOf("NORD FROST 200 ID FR SUV")).toBe("NORD FROST 200 ID");
    expect(lineOf("ICE ZERO FR 3")).toBe("ICE ZERO FR 3");
  });

  it("первое слово бренда не повторяется в названии и адресе", () => {
    expect(lineName("Ikon Tyres", "Ikon Autograph Ice 9 SUV")).toBe("Autograph Ice 9");
    expect(modelSlug("Ikon Tyres", "Ikon Autograph Ice 9")).toBe("autograph-ice-9");
    expect(modelSlug("Pirelli", "W-Ice ZERO")).toBe("w-ice-zero");
  });

  it("модель объединяет обычную и SUV-версию; цены и шипы из позиций", () => {
    const list = [
      tire({ id: "1", price: 9000 }),
      tire({ id: "2", model: "Ikon Autograph Ice 9 SUV", diameter: 18, price: 15000 }),
      tire({ id: "3", model: "Ikon Autograph Snow 3", studded: false, price: 8000 }),
      tire({ id: "4", brand: "Pirelli", brandSlug: "pirelli", model: "W-Ice ZERO", price: 12000 }),
    ];
    const ms = brandModels(list, "ikon");
    expect(ms.map((m) => m.slug)).toEqual(["autograph-snow-3", "autograph-ice-9"]);
    const ice9 = findModel(list, "ikon", "autograph-ice-9")!;
    expect(ice9.items.map((t) => t.id)).toEqual(["1", "2"]);
    expect([ice9.min, ice9.max, ice9.hasSuv, ice9.studded, ice9.name]).toEqual([9000, 15000, true, true, "Ikon Tyres Autograph Ice 9"]);
    expect(findModel(list, "ikon", "w-ice-zero")).toBeNull();
  });

  it("слаг, совпадающий с сегментом каталога, страницы не получает", () => {
    expect(brandModels([tire({ model: "R16" })], "ikon")).toEqual([]);
  });
});
