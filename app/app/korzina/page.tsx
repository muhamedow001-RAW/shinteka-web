import type { Metadata } from "next";
import CartView from "./CartView";
import { CATALOG, sizeLabel, totalQty } from "@/lib/catalog";
import { mountForWheel, tireKind } from "@/lib/prices";
import { getActivePoints, getDelivery, getPrices } from "@/lib/store";

export const metadata: Metadata = { title: "Корзина", robots: { index: false, follow: false } };

export default async function Korzina() {
  const [points, prices, delivery] = await Promise.all([getActivePoints(), getPrices(), getDelivery()]);
  const tires = CATALOG.map((t) => ({ id: t.id, slug: t.slug, name: `${t.brand} ${t.model}`, size: `${sizeLabel(t)} ${t.loadIndex}${t.speedIndex}`, price: t.price, diameter: t.diameter, max: totalQty(t), dot: t.dotYear, mount: { replace: mountForWheel(prices, "replace", tireKind(t), t.diameter), assemble: mountForWheel(prices, "assemble", tireKind(t), t.diameter) } }));
  return (
    <div className="wrap">
      <section className="section-tight"><h1>Корзина</h1></section>
      <CartView tires={tires} points={points.map(({ id, name, address, hours, lat, lng }) => ({ id, name, address, hours, lat, lng }))} zones={delivery.zones.map(({ id, name, price }) => ({ id, name, price }))} />
    </div>
  );
}
