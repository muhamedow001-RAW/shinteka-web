/** Прайс шиномонтажа: услуга × диаметр × класс авто, цена за 4 колеса (docs/structure.md §7.1). Цены демо. */
import { MOUNTING_PRICE } from "./catalog";

export type MountService = "replace" | "assemble" | "swap" | "balance";
export type CarClass = "car" | "suv";

export const MOUNT_SERVICES: { id: MountService; name: string; note: string; k: number }[] = [
  { id: "replace", name: "Сезонная замена шин", note: "снять колёса, перебортовать шины на дисках, балансировка, новые ниппели, поставить", k: 1 },
  { id: "assemble", name: "Сборка колёс", note: "новые шины на ваши диски с балансировкой — колёса забираете готовыми", k: 0.8 },
  { id: "swap", name: "Переустановка колёс в сборе", note: "снять и поставить готовые колёса, подтянуть с моментом", k: 0.35 },
  { id: "balance", name: "Балансировка", note: "4 колеса, грузики включены", k: 0.4 },
];

export const CAR_CLASSES: { id: CarClass; name: string; k: number }[] = [
  { id: "car", name: "Легковой", k: 1 },
  { id: "suv", name: "Кроссовер / внедорожник", k: 1.25 },
];

/** Надбавки к цене комплекта */
export const MOUNT_SURCHARGES = [
  { name: "Низкий профиль (45% и ниже)", pct: 20 },
  { name: "RunFlat, LT, C (лёгкогрузовые)", pct: 20 },
];

export const MOUNT_DIAMS = Object.keys(MOUNTING_PRICE).map(Number);

const round10 = (x: number) => Math.round(x / 10) * 10;

/** Цена за 4 колеса; 0 — диаметр не обслуживаем */
export function mountPrice(service: MountService, diameter: number, cls: CarClass = "car"): number {
  const base = MOUNTING_PRICE[diameter];
  if (!base) return 0;
  const s = MOUNT_SERVICES.find((x) => x.id === service)!;
  const c = CAR_CLASSES.find((x) => x.id === cls)!;
  return round10(base * s.k * c.k);
}

/** Услуги, которые можно заказать вместе с шинами в корзине */
export const ORDER_MOUNT_SERVICES: MountService[] = ["replace", "assemble"];
