import type { Metadata } from "next";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import CallButton from "@/components/CallButton";
import CallbackButton from "@/components/CallbackButton";
import Link from "@/components/Link";
import { setFull } from "@/lib/prices";
import { notFound } from "next/navigation";
import BookingForm from "@/components/BookingForm";
import YandexMap from "@/components/YandexMap";
import { ORG_ID } from "@/lib/ld";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import TireCard from "@/components/TireCard";
import { catalog, rub } from "@/lib/catalog";
import PriceSetTable from "@/components/PriceSetTable";
import { bookingDays, getActivePoints, getPoint, getPrices } from "@/lib/store";
import { nearText } from "@/lib/near";
import { SITE, bookingOnline, ymapsUrl } from "@/lib/site";
import { contacts } from "@/lib/contacts";
import { pageTexts } from "@/lib/texts/render";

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

/** Свой текст есть у трёх точек (lib/texts/pages/service.ts); новая точка из админки получает общий шаблон */
const OWN = ["yunona", "rustaveli", "yanino"] as const;
async function pointTexts(p: { id: string; name: string; address: string; hours: string }) {
  const prices = await getPrices();
  const t = await pageTexts("tochka", {
    "точка": p.name, "улица": street(p.address) || p.address, "адрес": p.address, "часы": p.hours, "рядом": nearText(p.id) ?? null, "монтаж R16": rub(setFull(prices, "car", 16)),
    "литые от": rub(Math.min(...prices.rimsCast.from)), "стальные от": rub(prices.rimsSteelFrom),
  });
  return { t, b: OWN.find((x) => x === p.id) ?? ("other" as const) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPoint((await params).point);
  if (!p || !p.active) return {};
  const { t, b } = await pointTexts(p);
  return {
    title: fitTitle(t.s(`${b}.title`)),
    description: fitDesc(t.with({ "заголовок": t.s(`${b}.h1`) }).s("seo.description")),
    alternates: { canonical: `/shinomontazh/${p.slug}/` }, openGraph: og(`/shinomontazh/${p.slug}/`),
  };
}

export default async function PointPage({ params }: Props) {
  const p = await getPoint((await params).point);
  if (!p || !p.active) notFound();
  const [prices, points, { t, b }, { phone }] = await Promise.all([getPrices(), getActivePoints(), pointTexts(p), contacts()]);
  const names = Object.fromEntries(points.map((x) => [x.id, x.name]));
  // то, что можно забрать и поставить сегодня; сначала комплекты
  const qty = (t: { stock: { pointId: string; qty: number }[] }) => t.stock.find((s) => s.pointId === p.id)?.qty ?? 0;
  const here = catalog().filter((t) => qty(t) > 0).sort((a, b) => Number(qty(b) >= 4) - Number(qty(a) >= 4) || a.price - b.price);
  const others = points.filter((x) => x.id !== p.id);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: p.name }]} />
      <section className="section-tight">
        <h1>{t.r(`${b}.h1`)}</h1>
        {t.p(`${b}.text`, { className: "lead" })}
        <p>{p.address} · {p.hours} · <a href={ymapsUrl(p.address)} target="_blank" rel="noopener">{t.s("prices.map")}</a></p>
      </section>
      <div className="grid-2">
        <YandexMap apiKey={SITE.ymapsKey} points={[{ ...p }]} height={360} />
        <div>
          <h2>{t.r("prices.h2")}</h2>
          <PriceSetTable prices={prices} limit={6} />
          <p style={{ marginTop: 12 }}><Link href="/shinomontazh/">{t.s("prices.link")}</Link></p>
        </div>
      </div>
      {bookingOnline() ? (
        <section className="section-tight">
          <h2>Записаться на {p.name}</h2>
          <BookingForm points={[{ id: p.id, name: p.name, address: p.address, hours: p.hours }]} initialPoint={p.id} {...bookingDays()} />
        </section>
      ) : t.on("how") && (
        <section className="section-tight">
          <h2>{t.r("how.h2")}</h2>
          {t.p("how.text")}
          {nearText(p.id) && <p>{t.r("how.near")} <a href={ymapsUrl(p.address)} target="_blank" rel="noopener">{t.s("how.nearMap")}</a>.</p>}
          <CallButton />
          <CallbackButton />
        </section>
      )}
      {here.length > 0 && t.on("here") && (
        <section className="section-tight">
          <h2>{t.r("here.h2")}</h2>
          <div className="grid-4">{here.slice(0, 8).map((t) => <TireCard key={t.id} t={t} names={names} />)}</div>
          <p style={{ marginTop: 12 }}><Link href={`/shiny/?tochka=${p.id}`} rel="nofollow">{t.s("here.link")}: {here.length} →</Link></p>
        </section>
      )}
      {t.on("more") && <section className="section-tight prose">
        <h2>{t.r("more.h2")}</h2>
        <p>{t.r("more.text")}{p.id === prices.storage.pointId && <> {t.r("more.storage")}</>}</p>
        {others.length > 0 && <p>{t.r("more.others")}: {others.map((x, i) => <span key={x.id}>{i > 0 && ", "}<Link href={`/shinomontazh/${x.slug}/`}>{x.name}</Link></span>)}.</p>}
      </section>}
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": ["TireShop", "AutoRepair"],
        "@id": `${SITE.url}/shinomontazh/${p.slug}/#shop`,
        parentOrganization: { "@id": ORG_ID },
        image: `${SITE.url}/opengraph-image.png`,
        currenciesAccepted: "RUB",
        name: `Шинтека — ${p.name}`,
        address: { "@type": "PostalAddress", streetAddress: p.address, ...(/Санкт-Петербург|СПб/i.test(p.address) ? { addressLocality: "Санкт-Петербург" } : /Ленинградская|Ленобл/i.test(p.address) ? { addressRegion: "Ленинградская область" } : {}), addressCountry: "RU" },
        geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng },
        telephone: phone,
        hasMap: ymapsUrl(p.address),
        openingHoursSpecification: openingSpec(p.hours),
        url: `${SITE.url}/shinomontazh/${p.slug}/`,
        priceRange: `${rub(Math.min(...prices.mount[0].total1))}–${rub(Math.max(...prices.mount[1].total1) * 4)}`,
      }} />
    </div>
  );
}
