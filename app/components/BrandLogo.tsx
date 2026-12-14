/**
 * Логотипы брендов — только файлы с официальных сайтов производителей (решение владельца 10.12), без перерисовки.
 * Файл кладём в public/brands/<slug>.svg и добавляем строку сюда с источником. Нет логотипа — показываем название текстом.
 */
const LOGOS: Record<string, { w: number; h: number; onDark?: boolean; ext?: "png"; source: string }> = {
  ikon: { w: 159, h: 36, source: "https://www.ikontyres.ru/ikon_logo.svg" },
  cordiant: { w: 1125, h: 114, onDark: true, source: "https://www.cordiant.ru/local/templates/cordiant_2023/images/logo_w_new.svg" },
  viatti: { w: 640, h: 227, source: "https://viatti.ru/files/images/viatti-logo__big2.svg" },
  landsail: { w: 248, h: 46, source: "https://landsail-tyres.com/wp-content/uploads/2018/12/Landsail-logo.svg" },
  gislaved: { w: 402, h: 132, source: "https://www.gislaved-tyres.com/ (logo-header.svg)" },
  kumho: { w: 180, h: 80, source: "https://www.kumhotire.com/resources/ru_images/common/menu_logo.svg" },
  pirelli: { w: 92, h: 28, source: "https://www.pirelli.com/tyres/en-ww/car/homepage (SVG логотипа из шапки)" },
  // PNG маленький (184×17) — не растягиваем больше родного размера
  nexen: { w: 184, h: 17, ext: "png", source: "https://www.nexentire.com/ru/assets/images/common/logo_black.png" },
  doublestar: { w: 287, h: 26, source: "https://doublestar.ru/ (SVG логотипа из шапки)" },
};

export const hasBrandLogo = (slug: string) => slug in LOGOS;

/** Логотип по высоте `height`; белый логотип (onDark) — на графитовой плашке */
export default function BrandLogo({ slug, name, height = 28 }: { slug: string; name: string; height?: number }) {
  const l = LOGOS[slug];
  if (!l) return null;
  const h = l.ext === "png" ? Math.min(height, l.h) : height;
  const width = Math.round((l.w / l.h) * h);
  // eslint-disable-next-line @next/next/no-img-element -- SVG-логотип: оптимизатору нечего сжимать
  const img = <img src={`/brands/${slug}.${l.ext ?? "svg"}`} alt={name} width={width} height={h} loading="lazy" decoding="async" style={{ width, height: h, maxWidth: "100%", objectFit: "contain" }} />;
  return <span className={l.onDark ? "brand-logo brand-logo-dark" : "brand-logo"}>{img}</span>;
}
