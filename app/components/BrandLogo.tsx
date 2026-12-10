/**
 * Логотипы брендов — только файлы с официальных сайтов производителей (решение владельца 10.12), без перерисовки.
 * Файл кладём в public/brands/<slug>.svg и добавляем строку сюда с источником. Нет логотипа — показываем название текстом.
 */
const LOGOS: Record<string, { w: number; h: number; onDark?: boolean; source: string }> = {
  ikon: { w: 159, h: 36, source: "https://www.ikontyres.ru/ikon_logo.svg" },
  cordiant: { w: 1125, h: 114, onDark: true, source: "https://www.cordiant.ru/local/templates/cordiant_2023/images/logo_w_new.svg" },
  viatti: { w: 640, h: 227, source: "https://viatti.ru/files/images/viatti-logo__big2.svg" },
  landsail: { w: 248, h: 46, source: "https://landsail-tyres.com/wp-content/uploads/2018/12/Landsail-logo.svg" },
  gislaved: { w: 402, h: 132, source: "https://www.gislaved-tyres.com/ (logo-header.svg)" },
};

export const hasBrandLogo = (slug: string) => slug in LOGOS;

/** Логотип по высоте `height`; белый логотип (onDark) — на графитовой плашке */
export default function BrandLogo({ slug, name, height = 28 }: { slug: string; name: string; height?: number }) {
  const l = LOGOS[slug];
  if (!l) return null;
  const width = Math.round((l.w / l.h) * height);
  // eslint-disable-next-line @next/next/no-img-element -- SVG-логотип: оптимизатору нечего сжимать
  const img = <img src={`/brands/${slug}.svg`} alt={name} width={width} height={height} loading="lazy" decoding="async" style={{ width, height, maxWidth: "100%", objectFit: "contain" }} />;
  return <span className={l.onDark ? "brand-logo brand-logo-dark" : "brand-logo"}>{img}</span>;
}
