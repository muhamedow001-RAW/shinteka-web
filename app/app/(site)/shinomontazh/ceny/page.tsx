import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import MountCalc from "@/components/MountCalc";
import { rub } from "@/lib/catalog";
import { setFull } from "@/lib/prices";
import { getPoints, getPrices } from "@/lib/store";
import { SITE } from "@/lib/site";
import { pageMeta, pageTexts } from "@/lib/texts/render";

const vars = async () => {
  const p = await getPrices(), [car] = p.mount;
  const set = (d: number) => rub(setFull(p, "car", d));
  return {
    "цены R15–R18": [15, 16, 17, 18].map((d) => `R${d} — ${set(d)}`).join(", "), "монтаж R15": set(15), "монтаж R16": set(16), "монтаж R17": set(17),
    "снять и поставить R16": rub((car.rows.find((r) => r.id === "wheel")?.cells[car.cols.indexOf("R16")] ?? 0) * 4),
  };
};
export const generateMetadata = async () => pageMeta("ceny", "/shinomontazh/ceny/", await vars());

export default async function MountPrices() {
  const [p, points, t] = await Promise.all([getPrices(), getPoints(), vars().then((v) => pageTexts("ceny", v))]);
  const [car, lp] = p.mount;
  const storagePoint = points.find((x) => x.id === p.storage.pointId);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: "Цены" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
      </section>

      <MountCalc prices={p} />

      {t.flow({
        full: (
      <section className="section-tight">
        <h2>{t.r("full.h2")}</h2>
        {t.p("full.text", { className: "muted" })}
        <div className="table-scroll">
          <table className="t num pr-main">
            <thead>
              <tr><th rowSpan={2}>Диаметр</th><th colSpan={2}>{car.title}</th><th colSpan={2}>{lp.title}</th></tr>
              <tr><th>1 колесо</th><th>4 колеса</th><th>1 колесо</th><th>4 колеса</th></tr>
            </thead>
            <tbody>
              {car.cols.map((c, i) => (
                <tr key={c}>
                  <td><b>{c}</b></td>
                  <td>{rub(car.total1[i])}</td><td><b>{rub(car.total1[i] * 4)}</b></td>
                  <td>{lp.total1[i] !== undefined ? rub(lp.total1[i]) : "—"}</td><td>{lp.total1[i] !== undefined ? <b>{rub(lp.total1[i] * 4)}</b> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>{car.note} {lp.note}</p>
      </section>
        ),
        swap: (
      <section className="section-tight prose">
        <h2>{t.r("swap.h2")}</h2>
        {t.p("swap.text")}
      </section>
        ),
        ops: (
      <section className="section-tight">
        <h2>{t.r("ops.h2")}</h2>
        {p.mount.map((m) => (
          <details key={m.kind} className="faq">
            <summary>{m.title} — по операциям, за 1 колесо</summary>
            <div className="table-scroll">
              <table className="t num">
                <thead><tr><th>Операция</th>{m.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>
                  {m.rows.map((r) => <tr key={r.id}><td>{r.name}</td>{r.cells.map((v, i) => <td key={i}>{v}</td>)}</tr>)}
                  <tr><td><b>Итого за колесо</b></td>{m.total1.map((v, i) => <td key={i}><b>{v}</b></td>)}</tr>
                </tbody>
              </table>
            </div>
          </details>
        ))}
      </section>
        ),
        rims: (
      <section className="section-tight grid-2">
        <div>
          <h2>{t.r("rims.h2")}</h2>
          <h3 className="pr-sub">{t.r("rims.cast")}</h3>
          <div className="pr-tiles">{p.rimsCast.cols.map((c, i) => <div key={c} className="pr-tile"><span className="small muted">{c}</span><b className="num">от {rub(p.rimsCast.from[i])}</b></div>)}</div>
          <h3 className="pr-sub">{t.r("rims.steel")}</h3>
          <div className="pr-tiles"><div className="pr-tile"><span className="small muted">Любой диаметр</span><b className="num">от {rub(p.rimsSteelFrom)}</b></div></div>
          {t.list("rims.links").map((x, i) => <p key={i} style={i ? undefined : { marginTop: 12 }}>{t.rich(x)}</p>)}
        </div>
        <div>
          <h2 id="hranenie">{t.r("rims.storage")}</h2>
          <p className="muted">{p.storage.note}{storagePoint && <> Адрес: <Link href={`/shinomontazh/${storagePoint.slug}/`}>{storagePoint.address}</Link>.</>}</p>
          <table className="t num" style={{ marginTop: 12 }}>
            <thead><tr><th></th>{p.storage.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              <tr><td>Шины без дисков</td>{p.storage.noRims.map((v, i) => <td key={i}>от {rub(v)}</td>)}</tr>
              <tr><td>Колёса с дисками</td>{p.storage.withRims.map((v, i) => <td key={i}>от {rub(v)}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </section>
        ),
        extras: (
      <section className="section-tight">
        <h2>{t.r("extras.h2")}</h2>
        <ul className="pr-list">{p.extras.map((x) => <li key={x.name}><span>{x.name}</span><i aria-hidden="true" /><b className="num">{x.price} ₽</b></li>)}</ul>
        <p className="small muted" style={{ marginTop: 12 }}>{p.footnote} {t.r("extras.note")}</p>
      </section>
        ),
      })}

      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "OfferCatalog",
        name: "Цены на шиномонтаж",
        url: `${SITE.url}/shinomontazh/ceny/`,
        itemListElement: p.mount.map((t) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name: `Шиномонтаж: ${t.title.toLowerCase()}, 1 колесо` },
          priceSpecification: { "@type": "PriceSpecification", minPrice: Math.min(...t.total1), maxPrice: Math.max(...t.total1), priceCurrency: "RUB" },
        })),
      }} />
    </div>
  );
}
