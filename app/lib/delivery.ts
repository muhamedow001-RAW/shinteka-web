/**
 * Доставка: 3 зоны с фиксированной ценой (владелец 01.12: 990 / 1290 / 1490 ₽; 3-я — ближайшие районы ЛО).
 * Цены и границы зон правятся в админке (/admin/dostavka/), хранятся в data/delivery.json. Здесь — без доступа к файлам.
 */

export type LatLng = [number, number];

export interface Zone {
  id: string;
  name: string;
  price: number;
  color: string;
  /** граница зоны: [широта, долгота] по кругу */
  poly: LatLng[];
}

export interface Delivery {
  zones: Zone[];
  note: string;
}

// Границы — примерные, для старта: владелец двигает вершины на карте в админке.
export const SEED_DELIVERY: Delivery = {
  zones: [
    {
      id: "z1", name: "Зона 1 — центр", price: 990, color: "#F2B705",
      poly: [[59.975, 30.235], [59.99, 30.33], [59.965, 30.43], [59.915, 30.43], [59.88, 30.37], [59.885, 30.27], [59.92, 30.215]],
    },
    {
      id: "z2", name: "Зона 2 — город в пределах КАД", price: 1290, color: "#F57C00",
      poly: [[60.095, 30.3], [60.07, 30.44], [60.02, 30.5], [59.94, 30.53], [59.86, 30.51], [59.81, 30.39], [59.805, 30.25], [59.84, 30.13], [59.88, 30.2], [59.99, 30.18], [60.05, 30.22]],
    },
    {
      id: "z3", name: "Зона 3 — ближайшие районы Ленобласти", price: 1490, color: "#7B8794",
      poly: [[60.19, 30.3], [60.15, 30.55], [60.03, 30.7], [59.9, 30.72], [59.76, 30.58], [59.69, 30.38], [59.72, 30.07], [59.82, 29.9], [59.95, 29.97], [60.06, 30.06], [60.16, 30.14]],
    },
  ],
  note: "Цена фиксированная за заказ. Адрес вне зон — стоимость назовёт менеджер.",
};

/** Точка внутри многоугольника (луч по долготе) */
export function inPoly([lat, lng]: LatLng, poly: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ai, bi] = poly[i], [aj, bj] = poly[j];
    if (bi > lng !== bj > lng && lat < ((aj - ai) * (lng - bi)) / (bj - bi) + ai) inside = !inside;
  }
  return inside;
}

/** Зона для точки: зоны вложены, берём первую по порядку (1 → 2 → 3), в которую попали */
export const zoneAt = (d: Delivery, p: LatLng) => d.zones.find((z) => inPoly(p, z.poly));
