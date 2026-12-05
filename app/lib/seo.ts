/**
 * Общие поля превью для соцсетей и мессенджеров (Open Graph). Картинка — app/opengraph-image.png
 * (Next подставляет её на всех страницах сам). og:url = canonical страницы.
 */
export const OG_BASE = { siteName: "Шинтека", locale: "ru_RU", type: "website" as const };
/** Картинка превью (1200×630) — явно на каждой странице: свой openGraph страницы перекрывает общий из layout */
export const OG_IMAGE = { url: "/opengraph-image.png", width: 1200, height: 630, alt: "Шинтека — шины и шиномонтаж в Санкт-Петербурге" };
export const og = (url: string, extra: Record<string, unknown> = {}) => ({ ...OG_BASE, url, images: [OG_IMAGE], ...extra });

const SUFFIX = " | Шинтека";
/** Title ≤ 70 знаков: длинный — без суффикса бренда (Яндекс и Google обрезают длинные заголовки) */
export function fitTitle(t: string): string | { absolute: string } {
  if (t.length + SUFFIX.length <= 70) return t;
  // всё равно длинно — отбрасываем хвост после последней запятой («…, 1 модель»)
  const short = t.length > 70 && t.lastIndexOf(", ") > 40 ? t.slice(0, t.lastIndexOf(", ")) : t;
  return { absolute: short };
}

/** Description ≤ 160 знаков: режем по границе фразы или слова, без обрыва посередине */
export function fitDesc(d: string, max = 160): string {
  const s = d.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const sentence = cut.lastIndexOf(". ");
  if (sentence > max * 0.6) return cut.slice(0, sentence + 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:—–-]\s*$/, "") + "…";
}
