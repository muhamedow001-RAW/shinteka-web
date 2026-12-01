/** Шинный калькулятор: геометрия размера и сравнение двух размеров (docs/structure.md §7.2). Чистые функции, без DOM. */

export interface Size { width: number; profile: number; diameter: number }

export const CALC_WIDTHS = Array.from({ length: 21 }, (_, i) => 135 + i * 10); // 135…335
export const CALC_PROFILES = Array.from({ length: 13 }, (_, i) => 25 + i * 5); // 25…85
export const CALC_DIAMS = Array.from({ length: 13 }, (_, i) => 12 + i); // 12…24

export const DEFAULT_A: Size = { width: 205, profile: 55, diameter: 16 };
export const DEFAULT_B: Size = { width: 215, profile: 55, diameter: 16 };

/** "205-55-16" → размер; только значения из списков калькулятора, иначе null */
export function parseSize(s: string | undefined | null): Size | null {
  const m = /^(\d{3})-(\d{2})-r?(\d{2})$/i.exec(String(s ?? "").trim());
  if (!m) return null;
  const size = { width: +m[1], profile: +m[2], diameter: +m[3] };
  return CALC_WIDTHS.includes(size.width) && CALC_PROFILES.includes(size.profile) && CALC_DIAMS.includes(size.diameter) ? size : null;
}

export const sizeParam = (s: Size) => `${s.width}-${s.profile}-${s.diameter}`;
export const sizeName = (s: Size) => `${s.width}/${s.profile} R${s.diameter}`;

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
  const sidewall = (s.width * s.profile) / 100;
  const rim = s.diameter * 25.4;
  const outer = rim + 2 * sidewall;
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
