import { ShMark } from "@/components/Logo";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import type { Metadata } from "next";
import TradeLine from "@/components/TradeLine";
import Link from "@/components/Link";
import CallbackButton from "@/components/CallbackButton";
import { bigCarExtra, mountForWheel, setFull, tireKind } from "@/lib/prices";
import { notFound, redirect } from "next/navigation";
import TireImage from "@/components/TireImage";
import TireCard, { SeasonBadge, StockBadge } from "@/components/TireCard";
import { AddToCart } from "@/components/cart";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { canonicalPath, catalog, SEASON_NAME, filterPath, getTire, pointQty, rub, sizeFull, sizeLabel, totalQty } from "@/lib/catalog";
import { landingLink } from "@/lib/landing-link";
import { lineName, modelPath } from "@/lib/models";
import { modelPathOfCard } from "@/lib/models-seen";
import { FRESH_TEXT, SUPPLIER_DAYS, stockWords } from "@/lib/stock";
import { ORG_ID, RETURN_POLICY, shippingLd } from "@/lib/ld";
import { getDelivery, getPoints, getPrices } from "@/lib/store";
import { SITE } from "@/lib/site";
import { loadKg, loadText, speedKmh, speedText } from "@/lib/indexes";

// цены и остатки из Tires Sync обновляются в фоне — страница пересобирается не реже раза в 5 минут
export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = getTire((await params).slug);
  if (!t) return {};
  const name = `${t.brand} ${t.model} ${sizeFull(t)} ${t.loadIndex}${t.speedIndex}`;
  return {
    title: fitTitle(`${name} купить в СПб — ${rub(t.price)}`),
    description: fitDesc(`Купить ${name} в Санкт-Петербурге: ${rub(t.price)} за шт${totalQty(t) >= 4 ? `, ${rub(t.price * 4)} за комплект` : ""}.${loadKg(t.loadIndex) ? ` Нагрузка до ${loadKg(t.loadIndex)} кг` : ""}${speedKmh(t.speedIndex) ? `, скорость до ${speedKmh(t.speedIndex)} км/ч` : ""}. Шиномонтаж в день покупки.`),
    alternates: { canonical: `/shina/${t.slug}/` }, // превью для соцсетей — фото шины через наш оптимизатор картинок (адрес на нашем домене, как требуют превью мессенджеров)
    openGraph: og(`/shina/${t.slug}/`, t.image ? { images: [{ url: `${SITE.url}/_next/image/?url=${encodeURIComponent(t.image.replace(SITE.url, ""))}&w=640&q=75`, width: 640, height: 640, alt: `${t.brand} ${t.model}` }] } : {}),
  };
}

export function generateStaticParams() {
  return catalog().map((t) => ({ slug: t.slug }));
}

export default async function TirePage({ params }: Props) {
  const { slug } = await params;
  const t = getTire(slug);
  if (!t) {
    // шину продали — ведём на страницу модели с другими размерами; переадресация временная: позиция может вернуться
    const model = modelPathOfCard(slug);
    if (model) redirect(model);
    notFound();
  }
  const [points, prices, { zones }] = await Promise.all([getPoints(), getPrices(), getDelivery()]);
  const name = `${t.brand} ${t.model}`;
  // меньше четырёх в наличии — цены за столько, сколько можно купить, а не за недоступный комплект
  const n = Math.max(1, Math.min(4, totalQty(t)));
  const mount = n === 4 ? setFull(prices, tireKind(t), t.diameter, t.lightTruck) : n * mountForWheel(prices, "replace", tireKind(t), t.diameter, t.lightTruck);
  const bigCar = bigCarExtra(prices, "replace", t) * n;
  const set = t.price * n;
  const others = catalog().filter((x) => x.id !== t.id && x.width === t.width && x.profile === t.profile && x.diameter === t.diameter && x.season === t.season).slice(0, 4);
  const sizes = catalog().filter((x) => x.brand === t.brand && x.model === t.model && x.id !== t.id);
  // ссылки на подборки размера: сразу на главную страницу набора, без повторов одного адреса
  const size = { width: t.width, profile: t.profile, diameter: t.diameter };
  const many = SEASON_NAME[t.season].many;
  const sameSize = [
    { f: { season: t.season, ...size }, label: `${many} ${sizeLabel(t)}` },
    ...(t.season === "winter" ? [{ f: { season: t.season, studded: t.studded, ...size }, label: `${t.studded ? "Шипованные" : "Нешипованные"} ${sizeLabel(t)}` }] : []),
    { f: size, label: `Все шины ${sizeLabel(t)}` },
    { f: { brand: t.brandSlug, ...size }, label: `${t.brand} ${sizeLabel(t)}` },
    { f: { season: t.season, diameter: t.diameter }, label: `${many} R${t.diameter}` },
  ].map(({ f, label }) => ({ ...landingLink(f)!, label })).filter((x, i, a) => a.findIndex((y) => y.href === x.href) === i);
  const pName = (id: string) => (id === "supplier" ? "Склад поставщика" : points.find((p) => p.id === id)?.name ?? id);

  return (
    <div className="wrap">
      <Crumbs items={[
        { name: "Шины", href: "/shiny/" },
        { name: SEASON_NAME[t.season].many, href: filterPath({ season: t.season }) },
        { name: sizeLabel(t), href: canonicalPath({ season: t.season, width: t.width, profile: t.profile, diameter: t.diameter }) },
        { name },
      ]} />
      <div className="pdp">
        <div className="pdp-img"><TireImage seed={t.id} season={t.season} size={340} src={t.image} alt={`Шина ${t.brand} ${t.model}`} /></div>
        <div className="stack">
          <h1>{name} {sizeFull(t)} {t.loadIndex}{t.speedIndex}</h1>
          <div className="row" style={{ gap: 6 }}>
            <SeasonBadge t={t} />
            {t.studded && <span className="badge b-all">Шипы</span>}
            {t.season === "winter" && !t.studded && <span className="badge b-all">Липучка</span>}
            {t.lightTruck && <span className="badge b-all">Лёгкогрузовая</span>}
            <StockBadge t={t} />
          </div>
          <div className="pdp-buy">
            <div className="tc-price num" style={{ fontSize: 32, lineHeight: "40px" }}>{rub(t.price)} <span className="small muted">за шт</span></div>
            {n === 4 ? <div className="num">Комплект 4 шт: <b>{rub(set)}</b></div> : <div className="num">Осталось {n} шт{n > 1 && <>: <b>{rub(set)}</b></>}</div>}
            <div className="pdp-total num">
              Шины {rub(set)} <span className="muted">+</span> монтаж R{t.diameter}{t.lightTruck ? "C" : ""} {rub(mount)} <span className="muted">=</span> <b>{rub(set + mount)}</b>
            </div>
            {bigCar > 0 ? <p className="small muted mount-extra">Кроссовер, внедорожник или минивэн — монтаж +{rub(bigCar)}</p> : tireKind(t) === "lp" && <p className="small muted mount-extra">Доплата за низкий профиль и RunFlat уже в цене монтажа</p>}
            <AddToCart tireId={t.id} max={totalQty(t)} bar={{ price: t.price, mount: mountForWheel(prices, "replace", tireKind(t), t.diameter, t.lightTruck) }} />
          </div>
          <ol className="next-steps" aria-label="Как получить">
            <li><b>Оформите заказ</b><span>оплата при получении</span></li>
            <li><b>Заберите на <Link href="/tochki/">точке</Link></b><span>{pointQty(t) > 0 ? "сегодня" : `через ${SUPPLIER_DAYS}, до точки привезём бесплатно`} или <Link href="/dostavka/">доставка</Link></span></li>
            <li><b>Поставим в день получения</b><span><Link href="/shinomontazh/ceny/">цены на монтаж</Link></span></li>
          </ol>
          <p className="small muted pdp-ask">Сомневаетесь, подойдёт ли шина? <CallbackButton label="Перезвоните мне" /> — подскажем по размеру и монтажу.</p>
          <h2 className="h3" style={{ marginTop: 8 }}>Наличие</h2>
          <table className="t num">
            <thead><tr><th>Где</th><th>Шт</th><th>Когда можно забрать</th></tr></thead>
            <tbody>{t.stock.filter((s) => (s.pointId === "supplier" ? stockWords(s.qty) : s.qty > 0)).map((s) => (
              <tr key={s.pointId}><td>{s.pointId === "supplier" ? "Склад" : pName(s.pointId)}</td><td>{s.pointId === "supplier" ? stockWords(s.qty) : s.qty}</td><td>{s.pointId === "supplier" ? `через ${SUPPLIER_DAYS} на любой точке` : "сегодня"}</td></tr>
            ))}</tbody>
          </table>
          <p className="small muted">Со склада заказ готовим к выдаче {SUPPLIER_DAYS} и бесплатно привозим на выбранную точку. Когда заказ будет готов, придёт уведомление или позвонит менеджер.</p>
        </div>
      </div>

      <section className="section-tight grid-2">
        <div>
          <h2>Характеристики</h2>
          <table className="t">
            <tbody>
              <tr><th>Размер</th><td>{sizeFull(t)} ({t.width} {t.profile} {t.diameter})</td></tr>
              <tr><th>Индекс нагрузки</th><td>{loadText(t.loadIndex)}</td></tr>
              <tr><th>Индекс скорости</th><td>{speedText(t.speedIndex)}</td></tr>
              <tr><th>Сезон</th><td>{SEASON_NAME[t.season].many}{t.season === "winter" ? (t.studded ? ", шипованные" : ", нешипованные") : ""}</td></tr>
              {t.euGrip && t.euNoise ? <tr><th>Евроэтикетка</th><td>Сцепление на мокрой дороге {t.euGrip}, шум {t.euNoise} дБ</td></tr> : null}
              {/* в фиде TS — страна бренда, не завода (Pirelli → «Италия», а продаём российского производства); страна производства — на боковине */}
              {t.country ? <tr><th>Страна бренда</th><td>{t.country}</td></tr> : null}
              {t.lightTruck ? <tr><th>Тип</th><td>Лёгкогрузовая (C) — для микроавтобусов, фургонов, малотоннажных грузовиков</td></tr> : null}
              <tr><th>RunFlat</th><td>{t.runflat ? "Да" : "Нет"}</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          <h2>В этом размере</h2>
          <div className="row" style={{ marginBottom: 24 }}>
            {sameSize.map((x) => <Link key={x.href} className="chip" href={x.href} rel={x.rel}>{x.label}</Link>)}
          </div>
          {sizes.length > 0 && (<>
            <h2>Другие размеры {name}</h2>
            <p className="small"><Link href={modelPath(t.brandSlug, t.brand, t.model)}>Все размеры и цены {t.brand} {lineName(t.brand, t.model)} →</Link></p>
            <div className="row">{sizes.map((x) => <Link key={x.id} className="chip" href={`/shina/${x.slug}/`}>{sizeFull(x)}</Link>)}</div>
          </>)}
          <div className="advice" style={{ marginTop: 24 }}>
            <span className="advice-ic" aria-hidden="true"><ShMark size={30} /></span>
            <p className="small">{FRESH_TEXT}</p>
          </div>
        </div>
      </section>

      {others.length > 0 && (
        <section className="section-tight">
          <h2>Похожие шины {sizeLabel(t)}</h2>
          <div className="grid-4">{others.map((x) => <TireCard key={x.id} t={x} names={Object.fromEntries(points.map((p) => [p.id, p.name]))} />)}</div>
          <p style={{ marginTop: 16 }}><Link href={canonicalPath({ season: t.season, width: t.width, profile: t.profile, diameter: t.diameter })}>Все {SEASON_NAME[t.season].many.toLowerCase()} шины {sizeLabel(t)} →</Link></p>
        </section>
      )}

      <TradeLine />

      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Product",
        name: `${name} ${sizeFull(t)} ${t.loadIndex}${t.speedIndex}`,
        brand: { "@type": "Brand", name: t.brand },
        ...(t.image ? { image: [t.image] } : {}), // фото из фида — для товарного сниппета Google и Яндекса
        sku: t.id,
        category: "Шины",
        description: `${many} шина ${name} ${sizeFull(t)}, индексы ${t.loadIndex}${t.speedIndex}${t.season === "winter" ? (t.studded ? ", шипованная" : ", без шипов") : ""}${t.runflat ? ", RunFlat" : ""}. Самовывоз с точек в Санкт-Петербурге и Янино с монтажом в день покупки или доставка по городу и области.`,
        offers: {
          "@type": "Offer",
          url: `${SITE.url}/shina/${t.slug}/`,
          priceCurrency: "RUB",
          price: t.price,
          availability: totalQty(t) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          itemCondition: "https://schema.org/NewCondition",
          seller: { "@id": ORG_ID },
          hasMerchantReturnPolicy: RETURN_POLICY,
          ...(zones.length ? { shippingDetails: shippingLd(zones) } : {}),
        },
        additionalProperty: [
          { "@type": "PropertyValue", name: "Размер", value: sizeFull(t) },
        ],
      }} />
    </div>
  );
}
