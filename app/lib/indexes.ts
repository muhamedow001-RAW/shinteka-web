/** Стандартные таблицы индексов шин (ETRTO / ISO 4000): нагрузка на одну шину и максимальная скорость */

const LOAD_KG: Record<number, number> = {
  70: 335, 71: 345, 72: 355, 73: 365, 74: 375, 75: 387, 76: 400, 77: 412, 78: 425, 79: 437,
  80: 450, 81: 462, 82: 475, 83: 487, 84: 500, 85: 515, 86: 530, 87: 545, 88: 560, 89: 580,
  90: 600, 91: 615, 92: 630, 93: 650, 94: 670, 95: 690, 96: 710, 97: 730, 98: 750, 99: 775,
  100: 800, 101: 825, 102: 850, 103: 875, 104: 900, 105: 925, 106: 950, 107: 975, 108: 1000, 109: 1030,
  110: 1060, 111: 1090, 112: 1120, 113: 1150, 114: 1180, 115: 1215, 116: 1250, 117: 1285, 118: 1320, 119: 1360, 120: 1400,
};

const SPEED_KMH: Record<string, number> = { L: 120, M: 130, N: 140, P: 150, Q: 160, R: 170, S: 180, T: 190, U: 200, H: 210, V: 240, W: 270, Y: 300 };

/** «94» или «107/105» (одинарная/сдвоенная) → кг для первого числа; null — нет в таблице */
export function loadKg(index: string | number): number | null {
  const n = parseInt(String(index), 10);
  return LOAD_KG[n] ?? null;
}

export function speedKmh(index: string): number | null {
  return SPEED_KMH[String(index).trim().toUpperCase()] ?? null;
}

/** «94 — до 670 кг на шину» / «T — до 190 км/ч» */
export const loadText = (i: string | number) => { const kg = loadKg(i); return kg ? `${i} — до ${kg.toLocaleString("ru-RU")} кг на шину` : String(i); };
export const speedText = (i: string) => { const v = speedKmh(i); return v ? `${i} — до ${v} км/ч` : i; };
