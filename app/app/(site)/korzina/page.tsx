import type { Metadata } from "next";
import CartView from "./CartView";
import { pageTexts } from "@/lib/texts/render";
import { getActivePoints, getDelivery } from "@/lib/store";

export const revalidate = 300;

export const metadata: Metadata = { title: "Корзина", robots: { index: false, follow: false } };

// Шины корзина запрашивает сама по номерам (cartTires): весь каталог в браузер не отдаём
export default async function Korzina() {
  const [points, delivery, t] = await Promise.all([getActivePoints(), getDelivery(), pageTexts("korzina", { "точка": "{точка}" })]);
  return (
    <div className="wrap">
      <section className="section-tight"><h1>{t.r("empty.h1")}</h1></section>
      <CartView t={t.all()} points={points.map(({ id, name, address, hours, lat, lng }) => ({ id, name, address, hours, lat, lng }))} zones={delivery.zones.map(({ id, name, price }) => ({ id, name, price }))} />
    </div>
  );
}
