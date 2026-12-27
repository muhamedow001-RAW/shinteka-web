import { NEAR } from "@/lib/near";
import Link from "@/components/Link";
import { Crumbs } from "@/components/JsonLd";
import PriceSetTable from "@/components/PriceSetTable";
import { rub } from "@/lib/catalog";
import { setFull } from "@/lib/prices";
import { getActivePoints, getPrices } from "@/lib/store";
import { pageMeta, pageTexts } from "@/lib/texts/render";

const plural = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? "адрес" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "адреса" : "адресов");

const vars = async () => {
  const [points, p] = await Promise.all([getActivePoints(), getPrices()]);
  const extra = (name: string) => p.extras.find((x) => x.name === name)?.price;
  const puncture = ([["жгут без снятия колеса", "Установка жгута без снятия колеса"], ["грибок", "Установка грибка"], ["заплатка", "Установка заплатки"]] as const)
    .map(([label, name]) => [label, extra(name)] as const).filter(([, v]) => v).map(([label, v]) => `${label} — ${v} ₽`);
  return {
    "монтаж от": rub(Math.min(...p.mount[0].total1) * 4), "монтаж R16": rub(setFull(p, "car", 16)), "адреса": `${points.length} ${plural(points.length)}`,
    "литые от": rub(Math.min(...p.rimsCast.from)), "стальные от": rub(p.rimsSteelFrom), "прокол": puncture.join(", ") || null,
  };
};
export const generateMetadata = async () => pageMeta("shinomontazh", "/shinomontazh/", await vars());

export default async function Shinomontazh() {
  const [points, prices, v] = await Promise.all([getActivePoints(), getPrices(), vars()]);
  const t = await pageTexts("shinomontazh", v);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
        <div className="row" style={{ marginTop: 24 }}><Link className="btn btn-primary" href="/tochki/">{t.s("hero.btn")}</Link></div>
      </section>
      {t.flow({
        prices: (
      <div className="grid-2">
        <div>
          <h2>{t.r("prices.h2")}</h2>
          <p className="small muted">{t.r("prices.note")}</p>
          <PriceSetTable prices={prices} />
          <p style={{ marginTop: 8 }}><Link href="/shinomontazh/ceny/">{t.s("prices.link")}</Link></p>
        </div>
        <div>
          <h2>{t.r("prices.points")}</h2>
          <div className="stack">{points.map((p) => <div key={p.id} className="card"><Link href={`/shinomontazh/${p.slug}/`}><b>{p.name}</b></Link><div className="small muted">{p.address} · {p.hours}</div>{NEAR[p.id] && <div className="small muted">{NEAR[p.id].title}</div>}</div>)}</div>
        </div>
      </div>
        ),
        about: (
      <section className="section-tight prose">
        <h2>{t.r("about.h2")}</h2>
        {t.p("about.text")}
        <h2>{t.r("about.h2b")}</h2>
        {t.p("about.rims")}
        {t.p("about.hole")}
      </section>
        ),
        faq: (<>
      <section className="section-tight prose">
        <h2>{t.r("faq.h2")}</h2>
        {t.faq("faq.list")}
      </section>
      {t.faqLd("faq.list")}
        </>),
      })}
    </div>
  );
}
