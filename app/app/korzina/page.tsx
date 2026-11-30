import type { Metadata } from "next";
import CartView from "./CartView";
import { CATALOG, sizeLabel, totalQty } from "@/lib/catalog";
import { MOUNT_DIAMS, mountPrice } from "@/lib/mounting";
import { getActivePoints } from "@/lib/store";

export const metadata: Metadata = { title: "Корзина", robots: { index: false, follow: false } };

export default async function Korzina() {
  const points = await getActivePoints();
  const tires = CATALOG.map((t) => ({ id: t.id, slug: t.slug, name: `${t.brand} ${t.model}`, size: `${sizeLabel(t)} ${t.loadIndex}${t.speedIndex}`, price: t.price, diameter: t.diameter, max: totalQty(t), dot: t.dotYear }));
  return (
    <div className="wrap">
      <section className="section-tight"><h1>Корзина</h1></section>
      <CartView tires={tires} points={points.map(({ id, name, address }) => ({ id, name, address }))} mounting={{ replace: Object.fromEntries(MOUNT_DIAMS.map((d) => [d, mountPrice("replace", d)])), assemble: Object.fromEntries(MOUNT_DIAMS.map((d) => [d, mountPrice("assemble", d)])) }} />
    </div>
  );
}
