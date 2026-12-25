import { brandsInStock, catalog, isLightTruck, isRunflat, isSuv, MIN_LANDING, SEASON_NAME, applyFilter, canonicalPath, filterPath, popularSizes, sizeLabel, type Filter } from "@/lib/catalog";
import { landingLink } from "@/lib/landing-link";
import type { MenuData } from "./CatalogMenu";

const count = (f: Filter) => applyFilter(f).length;

/** Данные меню из каталога: только непустые разделы, размеры и бренды — по числу моделей */
export function menuData(): MenuData {
  const seasonLinks: { f: Filter; label: string }[] = [
    { f: { season: "winter" }, label: "Зимние" },
    { f: { season: "winter", studded: true }, label: "Зимние шипованные" },
    { f: { season: "winter", studded: false }, label: "Зимние нешипованные" },
    { f: { season: "summer" }, label: "Летние" },
    { f: { season: "allseason" }, label: SEASON_NAME.allseason.many },
  ];
  const brandCount = brandsInStock().map((b) => ({ ...b, n: count({ brand: b.slug }) })).sort((a, b) => b.n - a.n);
  const diameters = Array.from(new Set(catalog().map((t) => t.diameter))).sort((a, b) => a - b);
  return {
    seasons: seasonLinks.map(({ f, label }) => ({ href: filterPath(f), label, count: count(f) })).filter((x) => x.count > 0),
    diameters: diameters.map((d) => ({ href: canonicalPath({ diameter: d }), label: `R${d}` })),
    // меню стоит на каждой странице: только размеры, которые есть в поиске
    sizes: popularSizes().filter((s) => { const l = landingLink({ width: s.width, profile: s.profile, diameter: s.diameter }); return l && !l.rel; }).slice(0, 10).map((s) => ({ href: canonicalPath({ width: s.width, profile: s.profile, diameter: s.diameter }), label: sizeLabel(s) })),
    brands: brandCount.slice(0, 12).map((b) => ({ href: filterPath({ brand: b.slug }), label: b.name, count: b.n })),
    extra: [
      { href: "/shiny/", label: "Все шины" },
      { href: "/shiny/na-avto/", label: "По марке авто" },
      ...(catalog().filter(isSuv).length >= MIN_LANDING ? [{ href: "/shiny/dlya-krossoverov/", label: "Для кроссоверов и внедорожников" }] : []),
      ...(catalog().filter(isLightTruck).length >= MIN_LANDING ? [{ href: "/shiny/legkogruzovye/", label: "Лёгкогрузовые (C) — для Газели" }] : []),
      ...(catalog().filter(isRunflat).length >= MIN_LANDING ? [{ href: "/shiny/runflat/", label: "RunFlat (ранфлет)" }] : []),
      { href: "/shiny-s-ustanovkoy/", label: "Шины с установкой" },
      { href: "/sovety/kalkulyator-shin/", label: "Шинный калькулятор" },
      { href: "/shinomontazh/ceny/", label: "Цены на шиномонтаж" },
    ],
    mobile: [
      { href: "/shinomontazh/", label: "Шиномонтаж" },
      { href: "/tochki/", label: "Точки на карте" },
      { href: "/voprosy/", label: "Вопросы и ответы" },
      { href: "/blog/", label: "Блог" },
      { href: "/sovety/", label: "Советы" },
      { href: "/dostavka/", label: "Доставка и оплата" },
      { href: "/kontakty/", label: "Контакты" },
    ],
  };
}
