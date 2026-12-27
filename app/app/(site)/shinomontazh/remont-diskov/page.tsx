import Link from "@/components/Link";
import CallbackButton from "@/components/CallbackButton";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { rub } from "@/lib/catalog";
import { extraPrice } from "@/lib/prices";
import { SITE } from "@/lib/site";
import { getActivePoints, getPrices } from "@/lib/store";
import { pageMeta, pageTexts } from "@/lib/texts/render";

// Правка и ремонт дисков: спрос СПб (Вордстат, 23.12) — «правка дисков в спб» 119, «ремонт литых дисков в спб» 95 в месяц;
// в топе — страницы услуги с ценами. Все цены — из прайса админки «Цены».
const PATH = "/shinomontazh/remont-diskov/";

const vars = async () => {
  const p = await getPrices(), check = extraPrice(p, "Проверка дисков на геометрию");
  return {
    "литые от": rub(Math.min(...p.rimsCast.from)), "стальные от": rub(p.rimsSteelFrom), "проверка": check ? `${check} ₽` : null,
    "цены литых": p.rimsCast.cols.map((c, i) => `${c} — от ${rub(p.rimsCast.from[i])}`).join(", "),
  };
};
export const generateMetadata = async () => pageMeta("remont-diskov", PATH, await vars());

export default async function RimRepair() {
  const [p, points, t] = await Promise.all([getPrices(), getActivePoints(), vars().then((v) => pageTexts("remont-diskov", v))]);
  const weld = extraPrice(p, "Аргонная сварка");
  const check = extraPrice(p, "Проверка дисков на геометрию");
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: "Ремонт дисков" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        <p className="lead">{t.r("hero.lead")}</p>
        <div className="row" style={{ marginTop: 24 }}><Link className="btn btn-primary" href="/tochki/">{t.s("hero.btn")}</Link><CallbackButton label={t.s("hero.cb")} /></div>
      </section>

      {t.flow({
        prices: (
      <section className="section-tight grid-2">
        <div>
          <h2>{t.r("prices.h2")}</h2>
          <table className="t num">
            <thead><tr><th>Диаметр</th><th>За 1 диск</th></tr></thead>
            <tbody>{p.rimsCast.cols.map((c, i) => <tr key={c}><td>{c}</td><td style={{ whiteSpace: "nowrap" }}><b>от {rub(p.rimsCast.from[i])}</b></td></tr>)}</tbody>
          </table>
        </div>
        <div>
          <h2>{t.r("prices.h2b")}</h2>
          <table className="t num">
            <thead><tr><th>Работа</th><th>Цена</th></tr></thead>
            <tbody>
              <tr><td>Правка стального диска, любой диаметр</td><td style={{ whiteSpace: "nowrap" }}><b>от {rub(p.rimsSteelFrom)}</b></td></tr>
              {weld && <tr><td>Аргонная сварка</td><td style={{ whiteSpace: "nowrap" }}><b>{weld} ₽</b></td></tr>}
              {check && <tr><td>Проверка геометрии</td><td style={{ whiteSpace: "nowrap" }}><b>{check} ₽</b></td></tr>}
            </tbody>
          </table>
          <p className="small muted" style={{ marginTop: 8 }}>{t.r("prices.note")}</p>
        </div>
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
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Service", name: "Ремонт и правка дисков", areaServed: "Санкт-Петербург", url: `${SITE.url}${PATH}`, provider: { "@type": "Organization", name: SITE.name, url: SITE.url }, offers: { "@type": "AggregateOffer", priceCurrency: "RUB", lowPrice: Math.min(p.rimsSteelFrom, ...p.rimsCast.from) } }} />
    </div>
  );
}
