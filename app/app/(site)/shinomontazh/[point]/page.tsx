import type { Metadata } from "next";
import { og } from "@/lib/seo";
import CallButton from "@/components/CallButton";
import CallbackButton from "@/components/CallbackButton";
import Link from "next/link";
import { setFull } from "@/lib/prices";
import { notFound } from "next/navigation";
import BookingForm from "@/components/BookingForm";
import YandexMap from "@/components/YandexMap";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { rub } from "@/lib/catalog";
import PriceSetTable from "@/components/PriceSetTable";
import { bookingDays, getPoint, getPrices } from "@/lib/store";
import { SITE, bookingOnline, ymapsUrl } from "@/lib/site";

type Props = { params: Promise<{ point: string }> };

/** «Санкт-Петербург, ул. Руставели, 1 (пометка)» → «ул. Руставели, 1»: адрес в title работает на локальные запросы (seo-semantics.md) */
/** «Ежедневно 9:00–20:00» → OpeningHoursSpecification на все дни; другой формат часов — без разметки, чтобы не соврать */
function openingSpec(hours: string) {
  const m = /^ежедневно\s+(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})$/i.exec(hours.trim());
  if (!m) return undefined;
  const t = (h: string, mm: string) => `${h.padStart(2, "0")}:${mm}`;
  return [{ "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], opens: t(m[1], m[2]), closes: t(m[3], m[4]) }];
}

const street = (a: string) => a.replace(/\(.*?\)/g, "").replace(/^(г\.\s*)?(Санкт-Петербург|СПб|Ленинградская обл\.?|Ленобласть)\s*,\s*/i, "").trim();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPoint((await params).point);
  if (!p || !p.active) return {};
  return {
    title: `Шиномонтаж ${p.name}${street(p.address) ? ` — ${street(p.address)}` : ""}: адрес, цены`,
    description: `Шиномонтаж «Шинтека» ${p.name}: ${p.address}. ${p.hours}. Шиномонтаж R16 — ${rub(setFull(await getPrices(), "car", 16))} за 4 колеса. Ежедневно, живая очередь.`,
    alternates: { canonical: `/shinomontazh/${p.slug}/` }, openGraph: og(`/shinomontazh/${p.slug}/`),
  };
}

export default async function PointPage({ params }: Props) {
  const p = await getPoint((await params).point);
  if (!p || !p.active) notFound();
  const prices = await getPrices();
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: p.name }]} />
      <section className="section-tight">
        <h1>Шиномонтаж «Шинтека» — {p.name}</h1>
        <p className="lead">{p.address} · {p.hours} · <a href={ymapsUrl(p.address)} target="_blank" rel="noopener">Открыть в Яндекс Картах</a></p>
      </section>
      <div className="grid-2">
        <YandexMap apiKey={SITE.ymapsKey} points={[{ ...p }]} height={360} />
        <div>
          <h2>Цены за комплект</h2>
          <PriceSetTable prices={prices} limit={6} />
          <p style={{ marginTop: 12 }}><Link href="/shinomontazh/">Все цены и вопросы →</Link></p>
        </div>
      </div>
      {bookingOnline() ? (
        <section className="section-tight">
          <h2>Записаться на {p.name}</h2>
          <BookingForm points={[{ id: p.id, name: p.name, address: p.address, hours: p.hours }]} initialPoint={p.id} {...bookingDays()} />
        </section>
      ) : (
        <section className="section-tight">
          <h2>Как попасть на монтаж</h2>
          <p>Приезжайте в часы работы: {p.hours}. Машины обслуживаем в порядке живой очереди.</p>
          <CallButton />
          <CallbackButton />
        </section>
      )}
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "AutoRepair",
        name: `Шинтека — ${p.name}`,
        address: { "@type": "PostalAddress", streetAddress: p.address, ...(/Санкт-Петербург|СПб/i.test(p.address) ? { addressLocality: "Санкт-Петербург" } : /Ленинградская|Ленобл/i.test(p.address) ? { addressRegion: "Ленинградская область" } : {}), addressCountry: "RU" },
        geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng },
        telephone: SITE.phone,
        hasMap: ymapsUrl(p.address),
        openingHoursSpecification: openingSpec(p.hours),
        url: `${SITE.url}/shinomontazh/${p.slug}/`,
        priceRange: `${rub(Math.min(...prices.mount[0].total1))}–${rub(Math.max(...prices.mount[1].total1) * 4)}`,
      }} />
    </div>
  );
}
