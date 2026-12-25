import type { Metadata } from "next";
import Link from "@/components/Link";
import CallbackButton from "@/components/CallbackButton";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { CARS_PATH, MAKES, bar, carPath, carTires, makeCars, makePath, makeRows, pressureText, type Make, type MakeSizeRow } from "@/lib/cars";
import { SEASON_NAME, canonicalPath, rub, sizeLabel, totalQty } from "@/lib/catalog";
import { seasonRank } from "@/lib/season";
import { wheelFull, wheelKind } from "@/lib/prices";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import { getPrices } from "@/lib/store";

const list = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} и ${a.at(-1)}`);
/** «LADA Niva Travel» → «Niva Travel»: марка уже в заголовке */
const short = (name: string) => name.split(" ").slice(1).join(" ");

export function makeMetadata(m: Make): Metadata {
  const cars = makeCars(m);
  const prices = cars.flatMap((c) => c.sizes.flatMap((x) => carTires(x))).map((t) => t.price);
  const diams = [...new Set(cars.flatMap((c) => c.sizes.map((x) => x.diameter)))].sort((a, b) => a - b);
  return {
    title: fitTitle(`Шины на ${m.acc} R${diams[0]}–R${diams.at(-1)}: размеры и цены в СПб`),
    description: fitDesc(`${m.ru}: заводские размеры шин для ${list(cars.map((c) => short(c.name)))}. ${prices.length ? `В наличии от ${rub(Math.min(...prices))}, ` : ""}цена комплекта с монтажом.`),
    alternates: { canonical: makePath(m) },
    openGraph: og(makePath(m)),
  };
}

export default async function MakeView({ make }: { make: Make }) {
  const cars = makeCars(make);
  const prices = await getPrices();
  const winter = makeRows(prices, cars, "winter");
  const summer = makeRows(prices, cars, "summer");
  // первым — сезон покупки: с марта летние, с сентября зимние
  const seasons = ([{ s: "winter", rows: winter }, { s: "summer", rows: summer }] as const).filter((x) => x.rows.length).sort((a, b) => seasonRank(a.s) - seasonRank(b.s));
  const min = (rows: MakeSizeRow[]) => Math.min(...rows.map((r) => r.row.set!));
  const spikes = winter.filter((r) => r.row.note.startsWith("с шипами"));
  const friction = winter.filter((r) => r.row.note.startsWith("липучка"));
  const mounts = [...new Map(cars.flatMap((c) => c.sizes.map((x) => {
    const sum = 4 * wheelFull(prices, wheelKind({ profile: x.profile, runflat: false }, c.big), x.diameter);
    return [`${x.diameter}/${sum}`, { d: x.diameter, sum }] as const;
  }))).values()].sort((a, b) => a.sum - b.sum);
  const missing = [...new Set(cars.flatMap((c) => c.sizes.filter((x) => !carTires(x).some((t) => totalQty(t) >= 4)).map(sizeLabel)))];
  const cheap = mounts[0], dear = mounts[mounts.length - 1];

  const norms = cars.flatMap((c) => { const text = pressureText(c); return text ? [{ c, text }] : []; });
  const FAQ: [string, string][] = [
    [`Какие шины подходят на ${make.acc}?`, `Размер зависит от модели. ${cars.map((c) => `${short(c.name)}: ${[...new Set(c.sizes.map(sizeLabel))].join(", ")}`).join(". ")}. Точный размер написан на табличке в проёме водительской двери и на боковине шины.`],
    ...(winter.length ? [[`Сколько стоят зимние шины на ${make.acc}?`, `Четыре шины вместе с полным шиномонтажом: ${[spikes.length ? `с шипами от ${rub(min(spikes))}` : "", friction.length ? `липучка от ${rub(min(friction))}` : ""].filter(Boolean).join(", ")}. Цена зависит от размера и модели шины.`] as [string, string]] : []),
    ...(summer.length ? [[`Сколько стоят летние шины на ${make.acc}?`, `Четыре шины вместе с полным шиномонтажом — от ${rub(min(summer))}. Цена зависит от размера и модели шины.`] as [string, string]] : []),
    [`Сколько стоит шиномонтаж на ${make.acc}?`, `Полный шиномонтаж четырёх колёс — от ${rub(cheap.sum)} (R${cheap.d})${dear.sum > cheap.sum ? ` до ${rub(dear.sum)} (R${dear.d})` : ""}. Туда входят снятие и установка, замена шины, балансировка и мойка.`],
    [`Какое давление в шинах ${make.ru}?`, `${norms.length ? `По руководствам к машинам: ${norms.map((n) => `${short(n.c.name)} — ${n.text}`).join(". ")}. ` : "Норма своя у каждой модели и каждого размера. "}Точная цифра указана на табличке в проёме водительской двери и в руководстве к машине. Проверяйте давление на холодных шинах.`],
  ];

  const table = (rows: MakeSizeRow[]) => (
    <div className="table-scroll">
      <table className="t t-fit t-set t-make">
        <thead><tr><th scope="col">Размер</th><th scope="col">Самая недорогая модель</th><th scope="col">4 шт с монтажом</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${sizeLabel(r.size)} ${r.row.key}`}>
              <td><Link href={canonicalPath({ width: r.size.width, profile: r.size.profile, diameter: r.size.diameter })}>{sizeLabel(r.size)}</Link> <span className="small muted">{r.cars.map(short).join(", ")}</span></td>
              <td><Link href={r.row.href}>{r.row.label}</Link> <span className="small muted">{r.row.note}, {rub(r.row.price)} за шину</span></td>
              <td className="num">{rub(r.row.set!)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "По марке авто", href: CARS_PATH }, { name: make.name }]} />
      <section className="section-tight">
        <h1>Шины на {make.acc}: размеры и цены</h1>
        <p className="lead">
          Заводские размеры для {list(cars.map((c) => short(c.name)))}.
          {winter.length + summer.length > 0 ? ` Четыре шины вместе с шиномонтажом — от ${rub(min([...winter, ...summer]))}.` : ""}
        </p>
      </section>

      <section className="section-tight" aria-labelledby="make-cars">
        <h2 id="make-cars">Размер шин {make.ru} по моделям</h2>
        <div className="table-scroll">
          <table className="t t-fit">
            <thead><tr><th scope="col">Машина</th><th scope="col">Размеры</th></tr></thead>
            <tbody>
              {cars.map((c) => (
                <tr key={c.slug}>
                  <td><Link href={carPath(c)}>{c.name}</Link></td>
                  <td>{c.sizes.map((x) => <div key={sizeLabel(x)}>{sizeLabel(x)}{x.version && <span className="small muted"> {x.version}</span>}</div>)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ marginTop: 12, maxWidth: "65ch" }}>{make.about}</p>
        <p className="small muted">Размеры взяты у производителя или его официального дилера, источник указан на странице каждой машины.</p>
      </section>

      {seasons.map(({ s, rows }) => (
        <section key={s} className="section-tight">
          <h2>{SEASON_NAME[s].many} шины на {make.acc}</h2>
          {table(rows)}
        </section>
      ))}

      {norms.length > 0 && (
        <section className="section-tight" aria-labelledby="davlenie">
          <h2 id="davlenie">Давление в шинах {make.ru}</h2>
          <div className="table-scroll">
            <table className="t t-fit">
              <thead><tr><th scope="col">Машина и шины</th><th scope="col">Перед / зад, бар</th></tr></thead>
              <tbody>
                {norms.flatMap(({ c }) => c.pressure!.rows.map((r) => (
                  <tr key={`${c.slug} ${r.label}`}><td><Link href={`${carPath(c)}#davlenie`}>{short(c.name)}</Link> <span className="small muted">{r.label}</span></td><td className="num">{bar(r.front)} / {bar(r.rear)}</td></tr>
                )))}
              </tbody>
            </table>
          </div>
          <p style={{ marginTop: 12, maxWidth: "65ch" }}>Это нормы из руководств для холодных шин и обычной загрузки. Цифры для полной загрузки, если завод их даёт, — на странице машины.</p>
        </section>
      )}

      <section className="section-tight">
        <div className="panel">
          <h2>Не нашли свою машину или размер?</h2>
          <p style={{ marginBottom: 12, maxWidth: "65ch" }}>{missing.length > 0 && `Полного комплекта сейчас нет в ${missing.length > 1 ? "размерах" : "размере"} ${list(missing)}. `}Ассортимент обновляется каждую неделю. Оставьте телефон, и мы позвоним, расскажем, что есть под вашу машину.</p>
          <CallbackButton label="Перезвоните мне" />
        </div>
      </section>

      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
        <p>Подробнее: <Link href="/voprosy/skolko-kachat-kolesa/">где найти норму давления</Link>, <Link href="/blog/datchiki-davleniya-tpms/">датчики давления и ошибка на панели</Link>, <Link href="/shinomontazh/ceny/">цены на шиномонтаж</Link>.</p>
      </section>

      <section className="section-tight">
        <h2>Шины на другие марки</h2>
        <div className="row">{MAKES.filter((m) => m.slug !== make.slug).map((m) => <Link key={m.slug} className="chip" href={makePath(m)}>{m.name}</Link>)}</div>
        <p style={{ marginTop: 12 }}><Link href={CARS_PATH}>Все машины →</Link></p>
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </div>
  );
}
