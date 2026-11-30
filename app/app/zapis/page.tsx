import type { Metadata } from "next";
import BookingForm from "@/components/BookingForm";
import { Crumbs } from "@/components/JsonLd";
import { bookingDays, getActivePoints } from "@/lib/store";

export const metadata: Metadata = { title: "Запись на шиномонтаж онлайн", robots: { index: false, follow: true }, alternates: { canonical: "/zapis/" } };

export default async function Zapis({ searchParams }: { searchParams: Promise<{ point?: string }> }) {
  const points = await getActivePoints();
  const { point } = await searchParams;
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: "Запись" }]} />
      <section className="section-tight">
        <h1>Запись на шиномонтаж</h1>
        <p className="lead">Выберите точку и свободное время. Подтвердим звонком; если планы поменяются — перенесём.</p>
      </section>
      <BookingForm points={points.map(({ id, name, address, hours }) => ({ id, name, address, hours }))} initialPoint={points.find((p) => p.slug === point)?.id} {...bookingDays()} />
    </div>
  );
}
