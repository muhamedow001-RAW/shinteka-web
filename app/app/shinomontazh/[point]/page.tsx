import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BookingForm from "@/components/BookingForm";
import YandexMap from "@/components/YandexMap";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { MOUNTING_PRICE, rub } from "@/lib/catalog";
import { bookingDays, getPoint } from "@/lib/store";
import { SITE } from "@/lib/site";

type Props = { params: Promise<{ point: string }> };

/** «Санкт-Петербург, ул. Руставели, 1 (пометка)» → «ул. Руставели, 1»: адрес в title работает на локальные запросы (seo-semantics.md) */
const street = (a: string) => a.replace(/\(.*?\)/g, "").replace(/^(г\.\s*)?(Санкт-Петербург|СПб|Ленинградская обл\.?|Ленобласть)\s*,\s*/i, "").trim();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPoint((await params).point);
  if (!p || !p.active) return {};
  return {
    title: `Шиномонтаж ${p.name}${street(p.address) ? ` — ${street(p.address)}` : ""}: запись онлайн, цены`,
    description: `Шиномонтаж «Шинтека» ${p.name}: ${p.address}. ${p.hours}. Комплект R16 — ${rub(MOUNTING_PRICE[16])} за 4 колеса. Запись онлайн.`,
    alternates: { canonical: `/shinomontazh/${p.slug}/` },
  };
}

export default async function PointPage({ params }: Props) {
  const p = await getPoint((await params).point);
  if (!p || !p.active) notFound();
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: p.name }]} />
      <section className="section-tight">
        <h1>Шиномонтаж «Шинтека» — {p.name}</h1>
        <p className="lead">{p.address} · {p.hours} · <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}>{p.phone}</a></p>
      </section>
      <div className="grid-2">
        <YandexMap apiKey={SITE.ymapsKey} points={[{ ...p }]} height={360} />
        <div>
          <h2>Цены за комплект</h2>
          <table className="t num"><tbody>{[14, 15, 16, 17, 18].map((d) => <tr key={d}><td>R{d}</td><td>{rub(MOUNTING_PRICE[d])}</td></tr>)}</tbody></table>
          <p style={{ marginTop: 12 }}><Link href="/shinomontazh/">Все цены и вопросы →</Link></p>
        </div>
      </div>
      <section className="section-tight">
        <h2>Записаться на {p.name}</h2>
        <BookingForm points={[{ id: p.id, name: p.name, address: p.address, hours: p.hours }]} initialPoint={p.id} {...bookingDays()} />
      </section>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "AutoRepair",
        name: `Шинтека — ${p.name}`,
        address: { "@type": "PostalAddress", streetAddress: p.address, ...(/Санкт-Петербург|СПб/i.test(p.address) ? { addressLocality: "Санкт-Петербург" } : /Ленинградская|Ленобл/i.test(p.address) ? { addressRegion: "Ленинградская область" } : {}), addressCountry: "RU" },
        geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng },
        telephone: p.phone,
        url: `${SITE.url}/shinomontazh/${p.slug}/`,
        priceRange: `${rub(MOUNTING_PRICE[13])}–${rub(MOUNTING_PRICE[22])}`,
      }} />
    </div>
  );
}
