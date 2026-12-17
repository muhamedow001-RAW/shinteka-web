import { brandsInStock, catalog, isLightTruck, isRunflat, isSuv, MIN_LANDING, SEASON_NAME, applyFilter, filterPath, sizeLabel, sizeSlug, type Filter } from "@/lib/catalog";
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
  const sizeCount = new Map<string, { w: number; p: number; d: number; n: number }>();
  for (const t of catalog()) {
    const k = sizeSlug(t.width, t.profile, t.diameter);
    const x = sizeCount.get(k) ?? { w: t.width, p: t.profile, d: t.diameter, n: 0 };
    x.n++;
    sizeCount.set(k, x);
  }
  const brandCount = brandsInStock().map((b) => ({ ...b, n: count({ brand: b.slug }) })).sort((a, b) => b.n - a.n);
  const diameters = Array.from(new Set(catalog().map((t) => t.diameter))).sort((a, b) => a - b);
  return {
    seasons: seasonLinks.map(({ f, label }) => ({ href: filterPath(f), label, count: count(f) })).filter((x) => x.count > 0),
    diameters: diameters.map((d) => ({ href: filterPath({ diameter: d }), label: `R${d}` })),
    sizes: [...sizeCount.values()].sort((a, b) => b.n - a.n).slice(0, 10).map((s) => ({ href: filterPath({ width: s.w, profile: s.p, diameter: s.d }), label: sizeLabel({ width: s.w, profile: s.p, diameter: s.d }) })),
    brands: brandCount.slice(0, 12).map((b) => ({ href: filterPath({ brand: b.slug }), label: b.name, count: b.n })),
    extra: [
      { href: "/shiny/", label: "Все шины" },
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
