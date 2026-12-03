/** Шинный калькулятор: геометрия размера и сравнение двух размеров (docs/structure.md §7.2). Чистые функции, без DOM. */

/** Метрический размер; для американского формата (31×10.5 R15) заполнено us — наружный Ø и ширина в дюймах */
export interface Size { width: number; profile: number; diameter: number; us?: { od: number; w: number } }

export const CALC_WIDTHS = Array.from({ length: 21 }, (_, i) => 135 + i * 10); // 135…335
export const CALC_PROFILES = Array.from({ length: 13 }, (_, i) => 25 + i * 5); // 25…85
export const CALC_DIAMS = Array.from({ length: 13 }, (_, i) => 12 + i); // 12…24

export const US_OD = Array.from({ length: 15 }, (_, i) => 26 + i); // 26…40″
export const US_W = Array.from({ length: 17 }, (_, i) => 7.5 + i * 0.5); // 7.5…15.5″
export const US_DIAMS = Array.from({ length: 9 }, (_, i) => 14 + i); // 14…22

/** Американский размер → Size: ширина в мм, серия — из высоты профиля (для таблиц) */
export function usSize(od: number, w: number, diameter: number): Size {
  const width = Math.round(w * 25.4);
  const profile = Math.round((((od - diameter) * 25.4) / 2 / width) * 100);
  return { width, profile, diameter, us: { od, w } };
}

export const DEFAULT_A: Size = { width: 205, profile: 55, diameter: 16 };
export const DEFAULT_B: Size = { width: 215, profile: 55, diameter: 16 };

/** "205-55-16" → размер; только значения из списков калькулятора, иначе null */
export function parseSize(s: string | undefined | null): Size | null {
  const u = /^(\d{2})x(\d{1,2}(?:\.5)?)-r?(\d{2})$/i.exec(String(s ?? "").trim());
  if (u) {
    const [od, w, d] = [+u[1], +u[2], +u[3]];
    return US_OD.includes(od) && US_W.includes(w) && US_DIAMS.includes(d) && od * 25.4 > d * 25.4 + 50 ? usSize(od, w, d) : null;
  }
  const m = /^(\d{3})-(\d{2})-r?(\d{2})$/i.exec(String(s ?? "").trim());
  if (!m) return null;
  const size = { width: +m[1], profile: +m[2], diameter: +m[3] };
  return CALC_WIDTHS.includes(size.width) && CALC_PROFILES.includes(size.profile) && CALC_DIAMS.includes(size.diameter) ? size : null;
}

export const sizeParam = (s: Size) => (s.us ? `${s.us.od}x${s.us.w}-${s.diameter}` : `${s.width}-${s.profile}-${s.diameter}`);
export const sizeName = (s: Size) => (s.us ? `${s.us.od}×${String(s.us.w).replace(".", ",")} R${s.diameter}` : `${s.width}/${s.profile} R${s.diameter}`);
/** Ссылка на посадочную размера — только для метрических (каталог метрический) */
export const sizeSlug = (s: Size) => `${s.width}-${s.profile}-r${s.diameter}`;

export interface Geometry {
  /** высота профиля (боковины), мм */
  sidewall: number;
  /** посадочный диаметр диска, мм */
  rim: number;
  /** наружный диаметр колеса, мм */
  outer: number;
  /** длина окружности, мм */
  circumference: number;
  /** оборотов на 1 км */
  revsPerKm: number;
  /** рекомендуемая ширина диска, дюймы [от, до] */
  rimWidth: [number, number];
}

const half = (x: number) => Math.round(x * 2) / 2;

export function geometry(s: Size): Geometry {
  const rim = s.diameter * 25.4;
  const outer = s.us ? s.us.od * 25.4 : rim + (2 * s.width * s.profile) / 100;
  const sidewall = (outer - rim) / 2;
  const circumference = Math.PI * outer;
  // ширина диска ≈ 70–85% ширины шины — общепринятый диапазон
  return { sidewall, rim, outer, circumference, revsPerKm: 1_000_000 / circumference, rimWidth: [half((s.width * 0.7) / 25.4), half((s.width * 0.85) / 25.4)] };
}

export type Verdict = "ok" | "acceptable" | "bad";

export interface Comparison {
  a: Geometry;
  b: Geometry;
  /** разница наружного диаметра, % (b относительно a) */
  diffPct: number;
  verdict: Verdict;
  /** изменение клиренса, мм */
  clearance: number;
  /** реальная скорость при показаниях спидометра (откалиброван под a) */
  speeds: { shown: number; real: number }[];
}

/** Пороги (решено 01.12): до 1,5% — оптимально, до 3% — допустимо, больше — не рекомендуется */
export function verdictFor(diffPct: number): Verdict {
  const d = Math.abs(diffPct);
  return d <= 1.5 ? "ok" : d <= 3 ? "acceptable" : "bad";
}

export function compare(sa: Size, sb: Size): Comparison {
  const a = geometry(sa);
  const b = geometry(sb);
  const ratio = b.outer / a.outer;
  const diffPct = (ratio - 1) * 100;
  return {
    a,
    b,
    diffPct,
    verdict: verdictFor(diffPct),
    clearance: (b.outer - a.outer) / 2,
    speeds: [60, 90, 110].map((shown) => ({ shown, real: shown * ratio })),
  };
}

/** Скорость реальная при показаниях спидометра (откалиброван под a) */
export const realSpeed = (shown: number, a: Geometry, b: Geometry) => (shown * b.outer) / a.outer;

// ——— Диски: ширина J (дюймы) и вылет ET (мм) ———
export interface Rim { j: number; et: number }
export const RIM_J = Array.from({ length: 17 }, (_, i) => 4 + i * 0.5); // 4…12
export const RIM_ET = Array.from({ length: 101 }, (_, i) => -40 + i); // −40…60

/** Диск по умолчанию: середина рекомендуемого диапазона ширины, ET 40 */
export function defaultRim(s: Size): Rim {
  const [lo, hi] = geometry(s).rimWidth;
  return { j: Math.round(((lo + hi) / 2) * 2) / 2, et: 40 };
}

/** Выступ шины над полкой диска с каждой стороны, мм: (ширина шины − J×25,4)/2 */
export const bulge = (s: Size, r: Rim) => (s.width - r.j * 25.4) / 2;

export type Seat = "ok" | "narrow" | "wide";
/** Посадка: диск в рекомендуемом диапазоне ширины для этой шины — ровная; уже — «узкий», шире — «широкий» */
export function seat(s: Size, r: Rim): Seat {
  const [lo, hi] = geometry(s).rimWidth;
  return r.j < lo ? "narrow" : r.j > hi ? "wide" : "ok";
}

/** Сдвиг края диска, мм: наружу (к крылу) и внутрь (к подвеске). Плюс — ближе к крылу / подвеске */
export function rimShift(r1: Rim, r2: Rim) {
  const half = ((r2.j - r1.j) * 25.4) / 2;
  return { outward: half - (r2.et - r1.et), inward: half + (r2.et - r1.et) };
}

/** Сдвиг боковины шины, мм: (ширина2−ширина1)/2 ± (ET1−ET2); без дисков — только от ширины */
export function tireShift(sa: Size, sb: Size, ra?: Rim, rb?: Rim) {
  const half = (sb.width - sa.width) / 2;
  const d = ra && rb ? ra.et - rb.et : 0;
  return { outward: half + d, inward: half - d };
}

/**
 * Сходство геометрии 0–100 (наш индекс, не норматив): штраф 20 баллов за каждый процент разницы диаметра
 * и 0,3 балла за мм разницы ширины. 1,5% → около 70, 3% → около 40.
 */
export function similarity(sa: Size, sb: Size): number {
  const d = Math.abs(compare(sa, sb).diffPct);
  return Math.max(0, Math.min(100, Math.round(100 - 20 * d - 0.3 * Math.abs(sb.width - sa.width))));
}

// ——— Альтернативные размеры из каталога ———
export interface CatalogSize { width: number; profile: number; diameter: number; min: number; models: number }
export interface Alternative extends CatalogSize { outer: number; diffPct: number }

/** Размеры каталога в пределах ±limit% наружного диаметра от штатного, по близости; сам штатный размер не включаем */
export function alternatives(base: Size, list: CatalogSize[], limit = 3): Alternative[] {
  const o = geometry(base).outer;
  return list
    .filter((x) => base.us || !(x.width === base.width && x.profile === base.profile && x.diameter === base.diameter))
    .map((x) => {
      const outer = geometry(x).outer;
      return { ...x, outer, diffPct: (outer / o - 1) * 100 };
    })
    .filter((x) => Math.abs(x.diffPct) <= limit)
    .sort((a, b) => Math.abs(a.diffPct) - Math.abs(b.diffPct));
}

/** "6.5-40" → диск; только значения из списков, иначе null */
export function parseRim(s: string | undefined | null): Rim | null {
  const m = /^(\d{1,2}(?:\.5)?)-(-?\d{1,2})$/.exec(String(s ?? "").trim());
  if (!m) return null;
  const r = { j: +m[1], et: +m[2] };
  return RIM_J.includes(r.j) && RIM_ET.includes(r.et) ? r : null;
}
