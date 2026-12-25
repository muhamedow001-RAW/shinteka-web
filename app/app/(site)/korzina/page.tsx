import type { Metadata } from "next";
import CartView from "./CartView";
import { getActivePoints, getDelivery } from "@/lib/store";

export const revalidate = 300;

export const metadata: Metadata = { title: "Корзина", robots: { index: false, follow: false } };

// Шины корзина запрашивает сама по номерам (cartTires): весь каталог в браузер не отдаём
export default async function Korzina() {
  const [points, delivery] = await Promise.all([getActivePoints(), getDelivery()]);
  return (
    <div className="wrap">
      <section className="section-tight"><h1>Корзина</h1></section>
      <CartView points={points.map(({ id, name, address, hours, lat, lng }) => ({ id, name, address, hours, lat, lng }))} zones={delivery.zones.map(({ id, name, price }) => ({ id, name, price }))} />
    </div>
  );
}
