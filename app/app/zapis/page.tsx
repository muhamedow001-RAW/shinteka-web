import type { Metadata } from "next";
import { og } from "@/lib/seo";
import { redirect } from "next/navigation";
import { bookingOnline } from "@/lib/site";
import BookingForm from "@/components/BookingForm";
import { Crumbs } from "@/components/JsonLd";
import { bookingDays, getActivePoints } from "@/lib/store";

export const metadata: Metadata = { title: "Запись на шиномонтаж онлайн", robots: { index: false, follow: true }, alternates: { canonical: "/zapis/" }, openGraph: og("/zapis/") };

export default async function Zapis({ searchParams }: { searchParams: Promise<{ point?: string }> }) {
  if (!bookingOnline()) redirect("/tochki/");
  const points = await getActivePoints();
  const { point } = await searchParams;
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: "Запись" }]} />
      <section className="section-tight">
        <h1>Запись на шиномонтаж</h1>
        <p className="lead">Выберите точку и свободное время. Мы свяжемся с вами по указанному телефону.</p>
      </section>
      <BookingForm points={points.map(({ id, name, address, hours }) => ({ id, name, address, hours }))} initialPoint={points.find((p) => p.slug === point)?.id} {...bookingDays()} />
    </div>
  );
}
