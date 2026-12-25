import { getTireById, sizeFull, totalQty } from "./catalog";
import { bigCarExtra, mountForWheel, tireKind, type Prices } from "./prices";
import { MAX_PER_LINE } from "./stock";

/** Позиция корзины: цены и остаток считает сервер, браузер получает только то, что лежит в корзине, а не весь каталог */
export interface CartTire {
  id: string;
  slug: string;
  name: string;
  size: string;
  price: number;
  diameter: number;
  max: number;
  /** цена монтажа за 1 колесо (из прайса) */
  mount: { replace: number; assemble: number };
  /** доплата за большую машину на колесо */
  bigCar: { replace: number; assemble: number };
  /** низкий профиль/RunFlat — доплата уже в цене */
  lp: boolean;
}

export function cartTiresOf(ids: string[], prices: Prices): CartTire[] {
  return [...new Set(ids)].flatMap((id) => {
    const t = getTireById(id);
    if (!t) return [];
    const kind = tireKind(t);
    const mount = (s: "replace" | "assemble") => mountForWheel(prices, s, kind, t.diameter, t.lightTruck);
    return [{
      id: t.id, slug: t.slug, name: `${t.brand} ${t.model}`, size: `${sizeFull(t)} ${t.loadIndex}${t.speedIndex}`,
      price: t.price, diameter: t.diameter, max: Math.min(totalQty(t), MAX_PER_LINE),
      mount: { replace: mount("replace"), assemble: mount("assemble") },
      bigCar: { replace: bigCarExtra(prices, "replace", t), assemble: bigCarExtra(prices, "assemble", t) },
      lp: kind === "lp",
    }];
  });
}
