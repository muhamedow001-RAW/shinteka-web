import type { Metadata } from "next";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import MountCalc from "@/components/MountCalc";
import { rub } from "@/lib/catalog";
import { setFull } from "@/lib/prices";
import { getPoints, getPrices } from "@/lib/store";
import { SITE } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const p = await getPrices();
  return {
    title: fitTitle("Цены на шиномонтаж в СПб: R13–R23, прайс и расчёт"),
    description: fitDesc(`Прайс на шиномонтаж в СПб: ${[15, 16, 17, 18].map((d) => `R${d} — ${rub(setFull(p, "car", d))}`).join(", ")} за 4 колеса. Низкий профиль, RunFlat, Газель (кат. C), ремонт дисков.`),
    alternates: { canonical: "/shinomontazh/ceny/" }, openGraph: og("/shinomontazh/ceny/"),
  };
}

export default async function MountPrices() {
  const [p, points] = await Promise.all([getPrices(), getPoints()]);
  const [car, lp] = p.mount;
  const storagePoint = points.find((x) => x.id === p.storage.pointId);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: "Цены" }]} />
      <section className="section-tight">
        <h1>Цены на шиномонтаж в Санкт-Петербурге</h1>
        <p className="lead">Введите размер шин — посчитаем цену за колесо и за комплект. Со своими шинами — по тем же ценам.</p>
      </section>

      <MountCalc prices={p} />

      <section className="section-tight">
        <h2>Полный шиномонтаж</h2>
        <p className="muted">Снятие и установка колеса, перебортовка, балансировка и мойка — цена за 1 колесо и за комплект из 4.</p>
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

      <section className="section-tight prose">
        <h2>Сколько стоит переобуть машину</h2>
        <p>Если шины нужно снять с дисков и поставить другие, легковая машина обойдётся в {rub(setFull(p, "car", 15))} за четыре колеса R15, {rub(setFull(p, "car", 16))} — R16, {rub(setFull(p, "car", 17))} — R17. Если второй комплект уже на своих дисках, платите только за снятие и установку: для R16 это {rub((car.rows.find((r) => r.id === "wheel")?.cells[car.cols.indexOf("R16")] ?? 0) * 4)}. Со своими шинами цена та же.</p>
        <p><Link href="/blog/shinomontazh-svoih-shin/">Что взять с собой, если шины свои →</Link></p>
      </section>

      <section className="section-tight">
        <h2>Из чего складывается цена</h2>
        {p.mount.map((t) => (
          <details key={t.kind} className="faq">
            <summary>{t.title} — по операциям, за 1 колесо</summary>
            <div className="table-scroll">
              <table className="t num">
                <thead><tr><th>Операция</th>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>
                  {t.rows.map((r) => <tr key={r.id}><td>{r.name}</td>{r.cells.map((v, i) => <td key={i}>{v}</td>)}</tr>)}
                  <tr><td><b>Итого за колесо</b></td>{t.total1.map((v, i) => <td key={i}><b>{v}</b></td>)}</tr>
                </tbody>
              </table>
            </div>
          </details>
        ))}
      </section>

      <section className="section-tight grid-2">
        <div>
          <h2>Ремонт дисков</h2>
          <h3 className="pr-sub">Правка литых дисков</h3>
          <div className="pr-tiles">{p.rimsCast.cols.map((c, i) => <div key={c} className="pr-tile"><span className="small muted">{c}</span><b className="num">от {rub(p.rimsCast.from[i])}</b></div>)}</div>
          <h3 className="pr-sub">Правка стальных дисков</h3>
          <div className="pr-tiles"><div className="pr-tile"><span className="small muted">Любой диаметр</span><b className="num">от {rub(p.rimsSteelFrom)}</b></div></div>
          <p style={{ marginTop: 12 }}><Link href="/shinomontazh/remont-diskov/">О ремонте дисков →</Link></p>
          <p><Link href="/shinomontazh/remont-shin/">Ремонт шин и проколов →</Link></p>
        </div>
        <div>
          <h2 id="hranenie">Хранение шин</h2>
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

      <section className="section-tight">
        <h2>Дополнительные работы</h2>
        <ul className="pr-list">{p.extras.map((x) => <li key={x.name}><span>{x.name}</span><i aria-hidden="true" /><b className="num">{x.price} ₽</b></li>)}</ul>
        <p className="small muted" style={{ marginTop: 12 }}>{p.footnote} Работаем ежедневно, машины обслуживаем в порядке живой очереди — <Link href="/tochki/">адреса точек</Link>.</p>
      </section>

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
