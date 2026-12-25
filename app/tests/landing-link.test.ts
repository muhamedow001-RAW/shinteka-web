import { describe, expect, it } from "vitest";
import { applyFilter, brandsInStock, canonicalPath, catalog, filterPath, MIN_LANDING, sizesList } from "@/lib/catalog";
import { landingIndexable, landingLink } from "@/lib/landing-link";
import { moreArticles, type Article } from "@/lib/content";
import { landingPaths } from "@/app/sitemap";

describe("ссылки на посадочные каталога", () => {
  it("пустая — без ссылки; корневые «Зимние» и «Летние» — всегда", () => {
    expect(landingLink({ width: 145, profile: 80, diameter: 13 })).toBeNull();
    expect(landingLink({ season: "summer" })?.href).toBe("/shiny/letnie/");
  });
  it("«шипованные» без сезона → «зимние шипованные»", () => {
    expect(canonicalPath({ studded: true })).toBe("/shiny/zimnie/shipovannye/");
  });
  it("бренд, у которого все шины размера шипованные, — одна страница, а не три", () => {
    for (const b of brandsInStock()) for (const s of sizesList()) {
      const f = { brand: b.slug, width: s.width, profile: s.profile, diameter: s.diameter };
      const all = applyFilter(f);
      if (all.length && all.every((t) => t.studded)) expect(canonicalPath({ ...f, season: "winter", studded: true })).toBe(filterPath(f));
    }
  });
  it("в поиск не идут тонкие страницы и почти повторы страницы размера", () => {
    for (const b of brandsInStock()) for (const s of sizesList()) {
      const size = { width: s.width, profile: s.profile, diameter: s.diameter };
      const n = applyFilter({ brand: b.slug, ...size }).length;
      if (n < MIN_LANDING || n > 0.7 * applyFilter(size).length) expect(landingIndexable({ brand: b.slug, ...size })).toBe(false);
    }
  });
  it("карта сайта не содержит страниц, на которые мы ставим nofollow", () => {
    const map = new Set(landingPaths());
    for (const d of new Set(catalog().map((t) => t.diameter))) for (const b of brandsInStock()) {
      const l = landingLink({ brand: b.slug, diameter: d });
      if (l?.rel) expect(map.has(l.href)).toBe(false);
    }
  });
});

describe("«Ещё по теме»", () => {
  const art = (slug: string, relatedLinks: Article["relatedLinks"] = []) => ({ slug, h1: slug, section: "voprosy", category: "shiny", status: "published", relatedLinks }) as unknown as Article;
  const list = ["a", "b", "c", "d", "e", "f", "g"].map((s) => art(s));
  it("на каждую статью ведёт столько же ссылок, сколько с неё", () => {
    const inbound = new Map<string, number>();
    for (const a of list) for (const x of moreArticles(a, list)) inbound.set(x.slug, (inbound.get(x.slug) ?? 0) + 1);
    expect([...inbound.values()]).toEqual(list.map(() => 4));
  });
  it("не повторяет саму статью и ручные ссылки", () => {
    const a = art("a", [{ href: "/voprosy/b/", label: "b" }]);
    expect(moreArticles(a, [a, ...list.slice(1)]).map((x) => x.slug)).toEqual(["c", "d", "e", "f"]);
  });
});
