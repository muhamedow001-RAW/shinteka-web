/** Колесо в миллиметрах: ширина шины, высота боковины, радиус посадки диска, ширина диска, вылет */
export interface Spec { W: number; H: number; Rr: number; J: number; ET: number; label: string }
export type Mode = "compare" | "overlay" | "car";
export interface Car { wb: number; front: number; rear: number; height: number; ref: number; k: number }
export interface StageState { mode: Mode; a: Spec; b: Spec; pads: { l: number; r: number; t: number; b: number }; car: Car }
export interface View { a: Spec; b: Spec; xa: number; xb: number; yaw: number; scale: number; ghost: number; seamPx?: number; seam?: number; w: number; h: number }
export interface Stage {
  set(st: StageState): void;
  /** −1…1: поворот за курсором; в «Наложении» — положение шторки */
  pointer(nx: number, ny: number): void;
  /** шторка «Наложения», −1…1 */
  seam?(v: number): void;
  /** мир (мм) → пиксели CSS */
  project(p: [number, number, number]): number[];
  view(): View;
  refreshText(): void;
  destroy(): void;
}
/** Точка сечения шины: z — поперёк, r — радиус, nz/nr — нормаль, t — толщина */
export interface ProfileRow { z: number; r: number; nz: number; nr: number; t: number }
export const WheelGL: {
  /** null, если WebGL недоступен */
  create(canvas: HTMLCanvasElement, opts: { reducedMotion?: boolean; onFrame?: (st: Stage) => void }): Stage | null;
  profile(s: Spec): { rows: ProfileRow[] };
};
