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

/** Тексты точек: район и что есть только здесь. Точка из админки без текста — общий шаблон */
const COPY: Record<string, { title: string; h1: string; text: string }> = {
  yunona: {
    title: "Шиномонтаж на Маршала Казакова, 35А (Юнона) — цены", h1: "Шиномонтаж на Юноне — ул. Маршала Казакова, 35А",
    text: "Точка в Красносельском районе. Меняем шины и выдаём заказы с сайта ежедневно с 9:00 до 20:00, в порядке живой очереди.",
  },
  rustaveli: {
    title: "Шиномонтаж на Руставели, 5 к9 — цены, хранение шин", h1: "Шиномонтаж на ул. Руставели, 5 к9",
    text: "Точка в Калининском районе, недалеко от Мурино. Здесь можно переобуться, забрать заказ с сайта и оставить шины на хранение. Ежедневно с 9:00 до 20:00, живая очередь.",
  },
  yanino: {
    title: "Шиномонтаж в Янино-1 рядом с Кудрово — цены и адрес", h1: "Шиномонтаж в Янино-1 — ул. Шоссейная, 60",
    text: "Точка во Всеволожском районе, ближайшая наша для Кудрово, Колтушей и Всеволожска. Ставим шины и выдаём заказы с сайта ежедневно с 9:00 до 20:00, в порядке живой очереди. Со своими шинами цена та же.",
  },
};
const copyOf = (p: { id: string; name: string; address: string; hours: string }) => COPY[p.id] ?? {
  title: `Шиномонтаж ${p.name}${street(p.address) ? ` — ${street(p.address)}` : ""}: адрес, цены`,
  h1: `Шиномонтаж «Шинтека» — ${p.name}`,
  text: `Меняем шины и выдаём заказы с сайта. ${p.hours}, живая очередь.`,
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPoint((await params).point);
  if (!p || !p.active) return {};
  return {
    title: fitTitle(copyOf(p).title),
    description: fitDesc(`${copyOf(p).h1}: полный шиномонтаж R16 — ${rub(setFull(await getPrices(), "car", 16))} за 4 колеса. ${p.hours}, живая очередь, можно со своими шинами.`),
    alternates: { canonical: `/shinomontazh/${p.slug}/` }, openGraph: og(`/shinomontazh/${p.slug}/`),
  };
}

export default async function PointPage({ params }: Props) {
  const p = await getPoint((await params).point);
  if (!p || !p.active) notFound();
  const [prices, points] = await Promise.all([getPrices(), getActivePoints()]);
  const names = Object.fromEntries(points.map((x) => [x.id, x.name]));
  // то, что можно забрать и поставить сегодня; сначала комплекты
  const qty = (t: { stock: { pointId: string; qty: number }[] }) => t.stock.find((s) => s.pointId === p.id)?.qty ?? 0;
  const here = catalog().filter((t) => qty(t) > 0).sort((a, b) => Number(qty(b) >= 4) - Number(qty(a) >= 4) || a.price - b.price);
  const others = points.filter((x) => x.id !== p.id);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: p.name }]} />
      <section className="section-tight">
        <h1>{copyOf(p).h1}</h1>
        <p className="lead">{copyOf(p).text}</p>
        <p>{p.address} · {p.hours} · <a href={ymapsUrl(p.address)} target="_blank" rel="noopener">Открыть в Яндекс Картах</a></p>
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
          {nearText(p.id) && <p>Что рядом, по прямой: {nearText(p.id)}. Дорогу с учётом пробок покажут <a href={ymapsUrl(p.address)} target="_blank" rel="noopener">Яндекс Карты</a>.</p>}
          <CallButton />
          <CallbackButton />
        </section>
      )}
      {here.length > 0 && (
        <section className="section-tight">
          <h2>Шины на этой точке сегодня</h2>
          <div className="grid-4">{here.slice(0, 8).map((t) => <TireCard key={t.id} t={t} names={names} />)}</div>
          <p style={{ marginTop: 12 }}><Link href={`/shiny/?tochka=${p.id}`} rel="nofollow">Все шины на точке: {here.length} →</Link></p>
        </section>
      )}
      <section className="section-tight prose">
        <h2>Что ещё делаем</h2>
        <p><Link href="/shinomontazh/remont-shin/">Ремонт шин и проколов</Link>. <Link href="/shinomontazh/remont-diskov/">Правка дисков</Link> — литые от {rub(Math.min(...prices.rimsCast.from))}, стальные от {rub(prices.rimsSteelFrom)}.{p.id === prices.storage.pointId && <> <Link href="/shinomontazh/ceny/#hranenie">Хранение шин</Link> — только на этой точке.</>}</p>
        {others.length > 0 && <p>Другие точки: {others.map((x, i) => <span key={x.id}>{i > 0 && ", "}<Link href={`/shinomontazh/${x.slug}/`}>{x.name}</Link></span>)}.</p>}
      </section>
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
        telephone: SITE.phone,
        hasMap: ymapsUrl(p.address),
        openingHoursSpecification: openingSpec(p.hours),
        url: `${SITE.url}/shinomontazh/${p.slug}/`,
        priceRange: `${rub(Math.min(...prices.mount[0].total1))}–${rub(Math.max(...prices.mount[1].total1) * 4)}`,
      }} />
    </div>
  );
}
