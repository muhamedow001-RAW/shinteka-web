import { describe, expect, it } from "vitest";
import { allBrands, brandsInStock, parseSegments } from "@/lib/catalog";
import { SITE_BRANDS } from "@/lib/brand-list";
import { SEED_BRANDS, canonicalBrandSlug } from "@/lib/brands-seed";
import { brandVars } from "@/lib/brands";
import { pageTexts } from "@/lib/texts/render";

describe("бренды сайта", () => {
  it("каждый бренд списка имеет описание", () => {
    for (const b of SITE_BRANDS) expect(SEED_BRANDS[b.slug]?.about, b.slug).toBeTruthy();
  });
  it("имена из фида сводятся к одному slug", () => {
    expect(canonicalBrandSlug("ikon-tyres")).toBe("ikon");
    expect(canonicalBrandSlug("pirelli-formula")).toBe("formula");
    expect(canonicalBrandSlug("бриджстоун")).toBe("bridgestone");
    expect(canonicalBrandSlug("кама")).toBe("kama");
    expect(canonicalBrandSlug("laufen")).toBe("laufenn");
  });
  it("в списке брендов нет дублей", () => {
    expect(new Set(allBrands().map((b) => b.slug)).size).toBe(allBrands().length);
  });
  it("бренд без наличия — только главная страница бренда", () => {
    const extra = allBrands().find((b) => !brandsInStock().some((x) => x.slug === b.slug))!;
    expect(parseSegments([extra.slug])).toEqual({ brand: extra.slug });
    expect(parseSegments(["zimnie", extra.slug])).toBeNull();
    expect(parseSegments([extra.slug, "205-55-r16"])).toBeNull();
  });
  it("короткие ответы без наличия — без выдумок", async () => {
    const q = (await pageTexts("brend", brandVars({ name: "Tunga" }, SEED_BRANDS.tunga.about, ["Юнона"]))).qa("quick.none");
    expect(q[0].q).toBe("Что за бренд Tunga?");
    expect(q.map((x) => x.a).join(" ")).not.toMatch(/под заказ|лучш|самы|запиш/i);
  });
});
