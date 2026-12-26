import type { Metadata } from "next";
import Link from "@/components/Link";
import SizeGo from "@/components/SizeGo";
import SizeRows from "@/components/SizeRows";
import { leftText } from "@/components/TireCard";
import TireImage from "@/components/TireImage";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { catalog, filterPath, MIN_LANDING, pointQty, rub, SEASON_NAME, sizeFull, totalQty } from "@/lib/catalog";
import { brandModels, modelAtDiameter, modelDiameters, modelDiamIndexable, modelDiamPath, type ModelLine } from "@/lib/models";
import { ruModelName } from "@/lib/ru-names";
import { modelIndexable } from "@/lib/models-seen";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import { SITE } from "@/lib/site";
import type { Tire } from "@/lib/types";
import { getActivePoints } from "@/lib/store";
import { FRESH_TEXT, SUPPLIER_DAYS } from "@/lib/stock";

// Страница модели /shiny/<бренд>/<модель>/: все размеры модели в наличии; /shiny/<бренд>/<модель>/r18/ — только диаметр R18
// (m — позиции диаметра, full — вся модель). Только данные каталога TS и
// подтверждённые условия магазина (монтаж в день покупки, оплата при получении, склад 1–2 дня → бесплатно до точки).

const plural = (n: number, one: string, few: string, many: string) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
const pathOf = (m: ModelLine) => `/shiny/${m.brandSlug}/${m.slug}/`;
const kind = (m: ModelLine) => {
  const s = SEASON_NAME[m.season].many.toLowerCase();
  if (m.season !== "winter") return `${s} шины`;
  return m.studded === true ? "зимние шипованные шины" : m.studded === false ? "зимние нешипованные шины (липучка)" : "зимние шины — есть шипованные и без шипов";
};
const diamRange = (m: ModelLine) => {
  const d = [...new Set(m.items.map((t) => t.diameter))].sort((a, b) => a - b);
  return d.length > 1 ? `R${d[0]}–R${d[d.length - 1]}` : `R${d[0]}`;
};

/** Разных размеров (один размер с разными индексами — один) */
const sizeCount = (m: ModelLine) => new Set(m.items.map((t) => sizeFull(t))).size;

/** Русское написание модели — так её тоже ищут («пирелли айс зеро») */
const ruOf = (m: ModelLine, d?: number) => {
  const ru = ruModelName(m.brandSlug, m.line);
  return ru && d ? `${ru} R${d}` : ru;
};

/** Страница «модель + диаметр» в поиске и в ссылках — только если она не тонкая и не повторяет страницу модели */
const diamLinked = (full: ModelLine, d: number) => modelDiamIndexable(full, d, MIN_LANDING);

export function modelMetadata(m: ModelLine, full?: ModelLine, d?: number): Metadata {
  const n = sizeCount(m);
  const path = d ? modelDiamPath(m, d) : pathOf(m);
  const name = d ? `${m.name} R${d}` : m.name;
  return {
    title: fitTitle(`Шины ${name} купить в СПб — от ${rub(m.min)}`),
    description: fitDesc(`${name}${ruOf(m) ? ` (${ruOf(m, d)})` : ""}${m.hasSuv ? " и SUV" : ""}: ${kind(m)}, ${n} ${plural(n, "размер", "размера", "размеров")}${d ? "" : ` ${diamRange(m)}`} в наличии от ${rub(m.min)} за шину. Монтаж в день покупки на своих точках в СПб, оплата при получении.`),
    alternates: { canonical: path },
    openGraph: og(path),
    robots: (d && full ? !diamLinked(full, d) : !modelIndexable(m)) ? { index: false, follow: true } : undefined,
  };
}

export default async function ModelView({ m, full, d }: { m: ModelLine; full?: ModelLine; d?: number }) {
  const all = full ?? m;
  const name = d ? `${m.name} R${d}` : m.name;
  const path = d ? modelDiamPath(m, d) : pathOf(m);
  const points = await getActivePoints();
  const n = m.items.length;
  // «комплект от» — только по размерам, где четыре шины действительно есть
  const sets = m.items.filter((t) => totalQty(t) >= 4).map((t) => t.price * 4);
  const setMin = sets.length ? Math.min(...sets) : 0;
  // на странице диаметра — другие модели бренда того же диаметра (их цены «от» — по этому диаметру)
  const brandOthers = brandModels(catalog(), m.brandSlug).filter((x) => x.slug !== m.slug);
  const sameDiam = d ? brandOthers.map((x) => ({ x: modelAtDiameter(x, d), whole: x })).filter((o): o is { x: ModelLine; whole: ModelLine } => !!o.x) : [];
  const others = sameDiam.length
    ? sameDiam.map(({ x, whole }) => ({ x, href: diamLinked(whole, d!) ? modelDiamPath(x, d!) : pathOf(x) }))
    : brandOthers.map((x) => ({ x, href: pathOf(x) }));
  const sizes = [...new Map(m.items.map((t) => [sizeFull(t), t])).values()];
  const suv = m.hasSuv;
  // «шипы / липучка» у размера — только если в модели есть и те и другие
  const extraOf = (t: Tire) => [/suv$/i.test(t.model) && "SUV", m.studded === null && m.season === "winter" && (t.studded ? "шипы" : "липучка")].filter(Boolean).join(", ");
  const photo = m.items.find((t) => t.image)?.image;
  // «… r18», «… r20» — самый частый хвост запросов по модели: цена «от» по каждому диаметру
  // На странице модели — ссылки на страницы диаметров (если они есть) или якоря в таблице; на странице диаметра — соседние диаметры
  const diams = modelDiameters(all).map((x) => ({ ...x, href: diamLinked(all, x.d) ? modelDiamPath(all, x.d) : `${pathOf(all)}#r${x.d}` }));

  const FAQ: [string, string][] = [
    [`Сколько стоят шины ${name}?`, `Сейчас от ${rub(m.min)} до ${rub(m.max)} за шину${setMin ? `, комплект из 4 шин — от ${rub(setMin)}` : ""}. Цена зависит от размера; цены по каждому размеру — в списке на этой странице.`],
    [`Какие размеры ${name} есть в наличии?`, `${n} ${plural(n, "позиция", "позиции", "позиций")}, ${d ? "диаметр" : "диаметры"} ${diamRange(m)}: ${sizes.slice(0, 8).map((t) => sizeFull(t)).join(", ")}${sizes.length > 8 ? " и другие" : ""}. Ассортимент обновляется каждую неделю.`],
    ...(m.season === "winter" ? [[`${name} — шипованная или нет?`, m.studded === true ? `Шипованная: все размеры ${name} в нашем каталоге — с шипами.` : m.studded === false ? `Нешипованная (липучка): все размеры ${name} в нашем каталоге — без шипов.` : `В нашем каталоге есть размеры и с шипами, и без — это указано в карточке каждой шины.`] as [string, string]] : []),
    ...(suv ? [[`Есть ли ${name} для кроссовера?`, `Да, часть размеров — версия SUV для кроссоверов и внедорожников, это указано в названии позиции. Подходящий размер — в руководстве по эксплуатации или на табличке в проёме водительской двери.`] as [string, string]] : []),
    [`Где купить ${name} в Санкт-Петербурге?`, `Закажите на сайте — оплата при получении. Шины со склада готовим к выдаче за 1–2 дня и бесплатно привозим на выбранную точку${points.length ? ` (${points.map((p) => p.name).join(", ")})` : ""}; монтаж — в день покупки. Есть и доставка по СПб и Ленобласти.`],
  ];

  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: m.brand, href: filterPath({ brand: m.brandSlug }) }, ...(d ? [{ name: m.line, href: pathOf(m) }, { name: `R${d}` }] : [{ name: m.line }])]} />
      <section className="mh">
        <div className="mh-ph"><TireImage seed={m.items[0].id} season={m.season} size={300} src={photo} alt={`Шина ${m.name}`} /></div>
        <div className="mh-main">
          <div className="mh-h">
            <h1>Шины {name}</h1>
            <p className="lead">{ruOf(m) ? `${ruOf(m, d)} — ${kind(m)}` : kind(m)[0].toUpperCase() + kind(m).slice(1)}{suv ? ", есть версия SUV для кроссоверов" : ""}</p>
          </div>
          <div className="mh-from num"><b>от {rub(m.min)}</b> <span className="muted">за шину{setMin > 0 && <> · комплект от {rub(setMin)}</>}</span> <span className="muted">{sizes.length} {plural(sizes.length, "размер", "размера", "размеров")} {diamRange(m)}</span></div>
          {diams.length > 1 && (
            <div className="chips">
              {d ? <Link className="chip" href={pathOf(all)}>Все размеры</Link> : <span className="chip on" aria-current="page">Все размеры</span>}
              {diams.map((x) => (x.d === d ? <span key={x.d} className="chip on" aria-current="page">R{x.d} — от {rub(x.min)}</span> : <Link key={x.d} className="chip" href={x.href}>R{x.d} — от {rub(x.min)}</Link>))}
            </div>
          )}
          <div className="mh-act"><SizeGo options={m.items.map((t) => ({ slug: t.slug, label: `${sizeFull(t)} ${t.loadIndex}${t.speedIndex}${extraOf(t) ? ` ${extraOf(t)}` : ""} — ${rub(t.price)}` }))} /></div>
          <p className="mh-facts">Монтаж в день покупки на своих точках, оплата при получении. Со склада готовим к выдаче {SUPPLIER_DAYS}.</p>
        </div>
      </section>

      <section className="section-tight">
        <h2>Размеры и цены {name}</h2>
        <SizeRows label={`Размеры и цены ${name}`} rows={m.items.map((t, i) => {
          const q = Math.min(4, totalQty(t));
          return {
            key: t.id, id: t.diameter !== m.items[i - 1]?.diameter ? `r${t.diameter}` : undefined, href: `/shina/${t.slug}/`,
            label: sizeFull(t), extra: [`${t.loadIndex}${t.speedIndex}`, extraOf(t)].filter(Boolean).join(" "),
            note: pointQty(t) > 0 ? "есть на точке" : leftText(t) ?? "", price: rub(t.price), sum: q > 1 ? `${q} шт — ${rub(q * t.price)}` : "",
          };
        })} />
        <p className="list-note">{FRESH_TEXT}</p>
      </section>

      {others.length > 0 && (
        <section className="section-tight">
          <h2>Другие модели {m.brand}{sameDiam.length ? ` R${d}` : ""}</h2>
          <div className="brand-models">
            {others.map(({ x, href }) => (
              <Link key={x.slug} href={href} className="brand-model">
                <b>{x.name}</b>
                <span className="small muted">{SEASON_NAME[x.season].many.toLowerCase()}{x.season === "winter" ? (x.studded === true ? " · шипы" : x.studded === false ? " · липучка" : "") : ""} · {x.items.length} {plural(x.items.length, "размер", "размера", "размеров")}</span>
                <span className="num">от {rub(x.min)}</span>
              </Link>
            ))}
          </div>
          <p className="small" style={{ marginTop: 12 }}>
            {d && <><Link href={pathOf(m)}>Все размеры {m.name} →</Link>{" · "}</>}
            <Link href={filterPath({ brand: m.brandSlug })}>Все шины {m.brand} →</Link>
          </p>
        </section>
      )}

      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
        <p>Цены на монтаж — в <Link href="/shinomontazh/ceny/">прайсе шиномонтажа</Link>, адреса — на странице <Link href="/tochki/">точек</Link>.</p>
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Product", name: `Шины ${name}`, ...(ruOf(m) ? { alternateName: `Шины ${ruOf(m, d)}` } : {}), ...(photo ? { image: [photo] } : {}), brand: { "@type": "Brand", name: m.brand },
        url: `${SITE.url}${path}`,
        offers: { "@type": "AggregateOffer", priceCurrency: "RUB", lowPrice: m.min, highPrice: m.max, offerCount: n, availability: "https://schema.org/InStock" },
      }} />
    </div>
  );
}
