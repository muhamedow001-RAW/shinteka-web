import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import TireImage from "@/components/TireImage";
import TireCard, { SeasonBadge, StockBadge } from "@/components/TireCard";
import { AddToCart } from "@/components/cart";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { CATALOG, MOUNTING_PRICE, SEASON_NAME, filterPath, getTire, rub, sizeLabel, sizeSlug, totalQty } from "@/lib/catalog";
import { getPoints } from "@/lib/store";
import { SITE } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = getTire((await params).slug);
  if (!t) return {};
  const name = `${t.brand} ${t.model} ${sizeLabel(t)} ${t.loadIndex}${t.speedIndex}`;
  return {
    title: `${name} — цена ${rub(t.price)}, ${SEASON_NAME[t.season].many.toLowerCase()}`,
    description: `Купить ${name} в Санкт-Петербурге: ${rub(t.price)} за шт, ${rub(t.price * 4)} за комплект. Год производства ${t.dotYear}. Шиномонтаж на своих точках.`,
    alternates: { canonical: `/shina/${t.slug}/` },
  };
}

export function generateStaticParams() {
  return CATALOG.map((t) => ({ slug: t.slug }));
}

export default async function TirePage({ params }: Props) {
  const t = getTire((await params).slug);
  if (!t) notFound();
  const points = await getPoints();
  const name = `${t.brand} ${t.model}`;
  const mount = MOUNTING_PRICE[t.diameter] ?? 0;
  const set = t.price * 4;
  const others = CATALOG.filter((x) => x.id !== t.id && x.width === t.width && x.profile === t.profile && x.diameter === t.diameter && x.season === t.season).slice(0, 4);
  const sizes = CATALOG.filter((x) => x.brand === t.brand && x.model === t.model && x.id !== t.id);
  const pName = (id: string) => (id === "supplier" ? "Склад поставщика" : points.find((p) => p.id === id)?.name ?? id);

  return (
    <div className="wrap">
      <Crumbs items={[
        { name: "Шины", href: "/shiny/" },
        { name: SEASON_NAME[t.season].many, href: filterPath({ season: t.season }) },
        { name: sizeLabel(t), href: filterPath({ season: t.season, width: t.width, profile: t.profile, diameter: t.diameter }) },
        { name },
      ]} />
      <div className="pdp">
        <div className="pdp-img"><TireImage seed={t.id} season={t.season} size={340} /></div>
        <div className="stack">
          <span className="muted">{t.brand}</span>
          <h1>{name} {sizeLabel(t)} {t.loadIndex}{t.speedIndex}</h1>
          <div className="row" style={{ gap: 6 }}>
            <SeasonBadge t={t} />
            {t.studded && <span className="badge b-all">Шипы</span>}
            <span className="badge b-dot">DOT {t.dotYear}</span>
            <StockBadge t={t} />
          </div>
          <div className="pdp-buy">
            <div className="tc-price num" style={{ fontSize: 32, lineHeight: "40px" }}>{rub(t.price)} <span className="small muted">за шт</span></div>
            <div className="num">Комплект 4 шт: <b>{rub(set)}</b></div>
            <div className="pdp-total num">
              Шины {rub(set)} <span className="muted">+</span> монтаж R{t.diameter} {rub(mount)} <span className="muted">=</span> <b>{rub(set + mount)}</b>
              <div className="small" style={{ color: "var(--c-success)", marginTop: 4 }}>Балансировка и ниппели включены — без доплат на месте.</div>
            </div>
            <div className="row">
              <AddToCart tireId={t.id} max={totalQty(t)} />
              <Link href="/zapis/" className="btn btn-quiet">Записаться на монтаж</Link>
            </div>
          </div>
          <h3 style={{ marginTop: 8 }}>Наличие</h3>
          <table className="t num">
            <thead><tr><th>Где</th><th>Шт</th><th>Когда можно забрать</th></tr></thead>
            <tbody>{t.stock.map((s) => (
              <tr key={s.pointId}><td>{pName(s.pointId)}</td><td>{s.qty > 20 ? ">20" : s.qty}</td><td>{s.pointId === "supplier" ? `на точке ${new Date(s.readyDate).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}` : "сегодня"}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </div>

      <section className="section-tight grid-2">
        <div>
          <h2>Характеристики</h2>
          <table className="t">
            <tbody>
              <tr><th>Размер</th><td>{sizeLabel(t)} ({t.width} {t.profile} {t.diameter})</td></tr>
              <tr><th>Индекс нагрузки / скорости</th><td>{t.loadIndex} / {t.speedIndex}</td></tr>
              <tr><th>Сезон</th><td>{SEASON_NAME[t.season].many}{t.season === "winter" ? (t.studded ? ", шипованные" : ", нешипованные") : ""}</td></tr>
              <tr><th>Год производства (DOT)</th><td>{t.dotYear}</td></tr>
              <tr><th>Евроэтикетка</th><td>Сцепление на мокрой дороге {t.euGrip}, шум {t.euNoise} дБ</td></tr>
              <tr><th>Страна производства</th><td>{t.country}</td></tr>
              <tr><th>RunFlat</th><td>{t.runflat ? "Да" : "Нет"}</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          {sizes.length > 0 && (<>
            <h2>Другие размеры {name}</h2>
            <div className="row">{sizes.map((x) => <Link key={x.id} className="chip" href={`/shina/${x.slug}/`}>{sizeLabel(x)}</Link>)}</div>
          </>)}
          <div className="advice" style={{ marginTop: 24 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/owl-advice.svg" alt="" width={72} height={72} />
            <p className="small">Год производства {t.dotYear} — шины хранились правильно и не потеряют свойств. Покупать «свежее» 1–2 года не обязательно: важнее хранение.</p>
          </div>
        </div>
      </section>

      {others.length > 0 && (
        <section className="section-tight">
          <h2>Похожие шины {sizeLabel(t)}</h2>
          <div className="grid-4">{others.map((x) => <TireCard key={x.id} t={x} />)}</div>
          <p style={{ marginTop: 16 }}><Link href={filterPath({ season: t.season, width: t.width, profile: t.profile, diameter: t.diameter })}>Все {SEASON_NAME[t.season].many.toLowerCase()} шины {sizeLabel(t)} →</Link></p>
        </section>
      )}

      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Product",
        name: `${name} ${sizeLabel(t)} ${t.loadIndex}${t.speedIndex}`,
        brand: { "@type": "Brand", name: t.brand },
        sku: t.id,
        category: "Шины",
        offers: {
          "@type": "Offer",
          url: `${SITE.url}/shina/${t.slug}/`,
          priceCurrency: "RUB",
          price: t.price,
          availability: totalQty(t) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          itemCondition: "https://schema.org/NewCondition",
        },
        additionalProperty: [
          { "@type": "PropertyValue", name: "Размер", value: sizeSlug(t.width, t.profile, t.diameter) },
          { "@type": "PropertyValue", name: "Год производства", value: t.dotYear },
        ],
      }} />
    </div>
  );
}
