import Link from "@/components/Link";
import CallbackButton from "@/components/CallbackButton";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { extraPrice } from "@/lib/prices";
import { SITE } from "@/lib/site";
import { getActivePoints, getPrices } from "@/lib/store";
import { pageMeta, pageTexts } from "@/lib/texts/render";
import type { Row } from "@/lib/texts/types";

// Ремонт шин и проколов: спрос СПб и область (Вордстат, 25.12) — «ремонт колес спб» 165, «ремонт шин спб» 126, «ремонт шин цена» 75 в месяц;
// в топе — страницы услуги с ценами. Все цены — из прайса админки «Цены»; нет строки в прайсе — нет и на странице.
const PATH = "/shinomontazh/remont-shin/";

const vars = async () => {
  const p = await getPrices();
  const plug = extraPrice(p, "Установка жгута без снятия колеса"), mushroom = extraPrice(p, "Установка грибка");
  return {
    "цены проколов": [plug && `жгут ${plug} ₽`, mushroom && `грибок ${mushroom} ₽`].filter(Boolean).join(", ") || "цены в прайсе",
    "жгут": plug ? `${plug} ₽` : null,
    "цены ремонта": ["Установка жгута без снятия колеса", "Установка заплатки", "Установка грибка"].map((n) => [n, extraPrice(p, n)]).filter(([, x]) => x).map(([n, x]) => `${n} — ${x} ₽`).join(", ") || null,
  };
};
export const generateMetadata = async () => pageMeta("remont-shin", PATH, await vars());

export default async function TireRepair() {
  const [p, points, t] = await Promise.all([getPrices(), getActivePoints(), vars().then((v) => pageTexts("remont-shin", v))]);
  // работы, которых нет в прайсе, не показываем
  const priced = (list: Row[]) => list.map(({ name, note }) => ({ name, note, price: extraPrice(p, name) })).filter((x) => x.price);
  const hole = priced(t.rows("prices.hole")), leak = priced(t.rows("prices.leak"));
  const plug = extraPrice(p, "Установка жгута без снятия колеса");
  const table = (list: typeof hole) => (
    <table className="t num">
      <thead><tr><th>Работа</th><th>Цена</th></tr></thead>
      <tbody>{list.map((x) => <tr key={x.name}><td>{x.name}<div className="small muted">{x.note}</div></td><td style={{ whiteSpace: "nowrap" }}><b>{x.price} ₽</b></td></tr>)}</tbody>
    </table>
  );
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: "Ремонт шин" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        <p className="lead">{t.r("hero.lead")}</p>
        <div className="row" style={{ marginTop: 24 }}><Link className="btn btn-primary" href="/tochki/">{t.s("hero.btn")}</Link><CallbackButton label={t.s("hero.cb")} /></div>
      </section>

      {t.flow({
        prices: (
      <section className="section-tight grid-2">
        {hole.length > 0 && <div>
          <h2>{t.r("prices.h2")}</h2>
          {table(hole)}
          <p className="small muted" style={{ marginTop: 8 }}>{t.r("prices.holeNote")}</p>
        </div>}
        {leak.length > 0 && <div>
          <h2>{t.r("prices.h2b")}</h2>
          {table(leak)}
          <p className="small muted" style={{ marginTop: 8 }}>{t.r("prices.leakNote")}</p>
        </div>}
      </section>
        ),
        what: (
      <section className="section-tight prose">
        <h2>{t.r("what.h2")}</h2>
        <table className="t">
          <thead><tr><th>Повреждение</th><th>Что делать</th></tr></thead>
          <tbody>
            {t.rows("what.table").map((x, i) => <tr key={i}><td>{t.rich(x.a)}</td><td>{t.rich(x.b)}</td></tr>)}
          </tbody>
        </table>
        {t.p("what.text")}
      </section>
        ),
        points: (
      <section className="section-tight">
        <h2>{t.r("points.h2")}</h2>
        <div className="grid-3">{points.map((x) => <div key={x.id} className="card"><Link href={`/shinomontazh/${x.slug}/`}><b>{x.name}</b></Link><div className="small muted">{x.address} · {x.hours}</div></div>)}</div>
      </section>
        ),
        faq: (<>
      <section className="section-tight prose">
        <h2>{t.r("faq.h2")}</h2>
        {t.faq("faq.list")}
        {t.p("faq.more")}
      </section>
      {t.faqLd("faq.list")}
        </>),
      })}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Service", name: "Ремонт шин и проколов", areaServed: "Санкт-Петербург", url: `${SITE.url}${PATH}`, provider: { "@type": "Organization", name: SITE.name, url: SITE.url }, ...(plug && /^\d+$/.test(plug) ? { offers: { "@type": "AggregateOffer", priceCurrency: "RUB", lowPrice: Number(plug) } } : {}) }} />
    </div>
  );
}
