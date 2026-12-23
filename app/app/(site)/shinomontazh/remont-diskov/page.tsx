import type { Metadata } from "next";
import Link from "next/link";
import CallbackButton from "@/components/CallbackButton";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { rub } from "@/lib/catalog";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { getActivePoints, getPrices } from "@/lib/store";

// Правка и ремонт дисков: спрос СПб (Вордстат, 23.12) — «правка дисков в спб» 119, «ремонт литых дисков в спб» 95 в месяц;
// в топе — страницы услуги с ценами. Все цены — из прайса админки «Цены».
const PATH = "/shinomontazh/remont-diskov/";
const extra = (list: { name: string; price: string }[], name: string) => list.find((x) => x.name === name)?.price.replace(/\d{4,}/g, (n) => Number(n).toLocaleString("ru-RU"));

export async function generateMetadata(): Promise<Metadata> {
  const p = await getPrices();
  const cast = Math.min(...p.rimsCast.from);
  return {
    title: fitTitle(`Правка дисков в СПб — литые от ${rub(cast)}, стальные от ${rub(p.rimsSteelFrom)}`),
    description: fitDesc(`Правка литых дисков в Санкт-Петербурге от ${rub(cast)}, стальных — от ${rub(p.rimsSteelFrom)}. Цены по диаметрам, проверка геометрии. Свои точки, ежедневно 9:00–20:00.`),
    alternates: { canonical: PATH }, openGraph: og(PATH),
  };
}

export default async function RimRepair() {
  const [p, points] = await Promise.all([getPrices(), getActivePoints()]);
  const weld = extra(p.extras, "Аргонная сварка");
  const check = extra(p.extras, "Проверка дисков на геометрию");
  const FAQ: [string, string][] = [
    ["Сколько стоит правка литого диска?", `Цена зависит от диаметра и повреждения: ${p.rimsCast.cols.map((c, i) => `${c} — от ${rub(p.rimsCast.from[i])}`).join(", ")}. Точную сумму мастер назовёт после осмотра.`],
    ["Как понять, что диск погнут?", "Чаще всего на скорости дрожит руль или кузов, колесо понемногу спускает, а балансировка помогает ненадолго. Точно покажет проверка на станке."],
    ["Любой ли диск можно выправить?", "Нет. Если диск треснул или погнут слишком сильно, безопаснее его заменить. Решение мастер принимает после осмотра."],
    ["Нужно ли записываться?", "Нет. Точки работают ежедневно с 9:00 до 20:00, машины обслуживаем в порядке живой очереди."],
  ];
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж", href: "/shinomontazh/" }, { name: "Ремонт дисков" }]} />
      <section className="section-tight">
        <h1>Ремонт и правка дисков в Санкт-Петербурге</h1>
        <p className="lead">Погнули диск в яме — приезжайте на точку: мастер осмотрит его и назовёт цену.{check ? ` Проверка геометрии — ${check} ₽.` : ""}</p>
        <div className="row" style={{ marginTop: 24 }}><Link className="btn btn-primary" href="/tochki/">Адреса и часы работы</Link><CallbackButton label="Перезвоните мне" /></div>
      </section>

      <section className="section-tight grid-2">
        <div>
          <h2>Правка литых дисков</h2>
          <table className="t num">
            <thead><tr><th>Диаметр</th><th>За 1 диск</th></tr></thead>
            <tbody>{p.rimsCast.cols.map((c, i) => <tr key={c}><td>{c}</td><td style={{ whiteSpace: "nowrap" }}><b>от {rub(p.rimsCast.from[i])}</b></td></tr>)}</tbody>
          </table>
        </div>
        <div>
          <h2>Стальные диски и другие работы</h2>
          <table className="t num">
            <thead><tr><th>Работа</th><th>Цена</th></tr></thead>
            <tbody>
              <tr><td>Правка стального диска, любой диаметр</td><td style={{ whiteSpace: "nowrap" }}><b>от {rub(p.rimsSteelFrom)}</b></td></tr>
              {weld && <tr><td>Аргонная сварка</td><td style={{ whiteSpace: "nowrap" }}><b>{weld} ₽</b></td></tr>}
              {check && <tr><td>Проверка геометрии</td><td style={{ whiteSpace: "nowrap" }}><b>{check} ₽</b></td></tr>}
            </tbody>
          </table>
          <p className="small muted" style={{ marginTop: 8 }}>Снятие и монтаж шины, балансировка — по <Link href="/shinomontazh/ceny/">прайсу шиномонтажа</Link>.</p>
        </div>
      </section>

      <section className="section-tight">
        <h2>Куда приехать</h2>
        <div className="grid-3">{points.map((x) => <div key={x.id} className="card"><Link href={`/shinomontazh/${x.slug}/`}><b>{x.name}</b></Link><div className="small muted">{x.address} · {x.hours}</div></div>)}</div>
      </section>

      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
        <p><Link href="/voprosy/kak-ponyat-chto-disk-pognut/">Подробно: как понять, что диск погнут, и что делать →</Link></p>
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Service", name: "Ремонт и правка дисков", areaServed: "Санкт-Петербург", url: `${SITE.url}${PATH}`, provider: { "@type": "Organization", name: SITE.name, url: SITE.url }, offers: { "@type": "AggregateOffer", priceCurrency: "RUB", lowPrice: Math.min(p.rimsSteelFrom, ...p.rimsCast.from) } }} />
    </div>
  );
}
