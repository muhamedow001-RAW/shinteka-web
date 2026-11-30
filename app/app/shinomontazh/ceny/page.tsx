import type { Metadata } from "next";
import Link from "next/link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { rub } from "@/lib/catalog";
import { CAR_CLASSES, MOUNT_DIAMS, MOUNT_SERVICES, MOUNT_SURCHARGES, mountPrice } from "@/lib/mounting";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: `Цены на шиномонтаж в СПб — R${MOUNT_DIAMS[0]}–R${MOUNT_DIAMS.at(-1)}, за 4 колеса`,
  description: `Прайс шиномонтажа Шинтеки: сезонная замена шин от ${rub(mountPrice("replace", MOUNT_DIAMS[0]))} за 4 колеса, сборка колёс, переустановка, балансировка. Легковые и кроссоверы, без доплат за ниппели.`,
  alternates: { canonical: "/shinomontazh/ceny/" },
};

export default function MountPrices() {
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: "Цены" }]} />
      <section className="section-tight">
        <h1>Цены на шиномонтаж</h1>
        <p className="lead">Цена за 4 колеса. Балансировка, ниппели и грузики уже включены — на месте ничего не доплачиваете.</p>
        <div className="row" style={{ marginTop: 24 }}><Link className="btn btn-primary" href="/zapis/">Записаться онлайн</Link></div>
      </section>

      {CAR_CLASSES.map((c) => (
        <section key={c.id} className="section-tight">
          <h2>{c.name}</h2>
          <div className="table-scroll">
            <table className="t num">
              <thead><tr><th>Диаметр</th>{MOUNT_SERVICES.map((s) => <th key={s.id}>{s.name}</th>)}</tr></thead>
              <tbody>{MOUNT_DIAMS.map((d) => (
                <tr key={d}><td><b>R{d}</b></td>{MOUNT_SERVICES.map((s) => <td key={s.id}>{rub(mountPrice(s.id, d, c.id))}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      ))}

      <section className="section-tight grid-2">
        <div>
          <h2>Что входит</h2>
          <dl className="stack">{MOUNT_SERVICES.map((s) => <div key={s.id}><dt><b>{s.name}</b></dt><dd className="muted">{s.note}</dd></div>)}</dl>
        </div>
        <div>
          <h2>Надбавки</h2>
          <table className="t"><tbody>{MOUNT_SURCHARGES.map((x) => <tr key={x.name}><td>{x.name}</td><td className="num">+{x.pct}%</td></tr>)}</tbody></table>
          <p className="small muted" style={{ marginTop: 8 }}>Шины купили у нас — замену можно оплатить сразу в заказе. Цены демо, уточняются.</p>
        </div>
      </section>

      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "OfferCatalog",
        name: "Цены на шиномонтаж",
        url: `${SITE.url}/shinomontazh/ceny/`,
        itemListElement: MOUNT_SERVICES.map((s) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name: `${s.name}, 4 колеса` },
          priceSpecification: { "@type": "PriceSpecification", minPrice: mountPrice(s.id, MOUNT_DIAMS[0]), maxPrice: mountPrice(s.id, MOUNT_DIAMS.at(-1)!, "suv"), priceCurrency: "RUB" },
        })),
      }} />
    </div>
  );
}
