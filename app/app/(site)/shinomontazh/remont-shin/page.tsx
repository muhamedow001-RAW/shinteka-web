import type { Metadata } from "next";
import Link from "@/components/Link";
import CallbackButton from "@/components/CallbackButton";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import { extraPrice } from "@/lib/prices";
import { SITE } from "@/lib/site";
import { getActivePoints, getPrices } from "@/lib/store";

// Ремонт шин и проколов: спрос СПб и область (Вордстат, 25.12) — «ремонт колес спб» 165, «ремонт шин спб» 126, «ремонт шин цена» 75 в месяц;
// в топе — страницы услуги с ценами. Все цены — из прайса админки «Цены»; нет строки в прайсе — нет и на странице.
const PATH = "/shinomontazh/remont-shin/";

export async function generateMetadata(): Promise<Metadata> {
  const p = await getPrices();
  const plug = extraPrice(p, "Установка жгута без снятия колеса"), mushroom = extraPrice(p, "Установка грибка");
  const from = [plug && `жгут ${plug} ₽`, mushroom && `грибок ${mushroom} ₽`].filter(Boolean).join(", ");
  return {
    title: fitTitle(`Ремонт шин и проколов в СПб${from ? ` — ${from}` : ""}`),
    description: fitDesc(`Ремонт шин в Санкт-Петербурге${from ? `: ${from}` : ""}. Какой прокол чинят, а когда шину меняют. Свои точки, ежедневно 9:00–20:00, без записи.`),
    alternates: { canonical: PATH }, openGraph: og(PATH),
  };
}

export default async function TireRepair() {
  const [p, points] = await Promise.all([getPrices(), getActivePoints()]);
  const rows = (list: [string, string][]) => list.map(([name, note]) => ({ name, note, price: extraPrice(p, name) })).filter((x) => x.price);
  const hole = rows([
    ["Установка жгута без снятия колеса", "Снаружи, шину с диска не снимаем"],
    ["Установка заплатки", "Изнутри, шину снимаем с диска"],
    ["Установка грибка", "Изнутри: ножка закрывает канал, шляпка — внутренний слой"],
  ]);
  const leak = rows([
    ["Замена вентиля", "Воздух идёт через ниппель"],
    ["Чистка обода шины", "Грязь между шиной и диском"],
    ["Зачистка диска и нанесение герметика", "Ржавчина или налёт на ободе"],
    ["Проверка дисков на геометрию", "Подозрение, что диск погнут"],
    ["Установка запаски", "Шину сегодня не починить"],
  ]);
  const plug = extraPrice(p, "Установка жгута без снятия колеса");
  const FAQ: [string, string][] = [
    ...(hole.length ? [["Сколько стоит ремонт прокола?", `${hole.map((x) => `${x.name} — ${x.price} ₽`).join(", ")}. Способ мастер выбирает после осмотра.`] as [string, string]] : []),
    ["Ремонтируете ли боковой порез?", "Производители шин советуют боковину не ремонтировать: заплатка держит воздух, но не возвращает прочность. Такую шину меняют."],
    ["Можно ли ездить со жгутом?", "До шиномонтажа — да. Жгут ставят снаружи, и внутрь шины никто не заглядывает, поэтому при первой возможности покажите её мастеру."],
    ["Чините ли шины RunFlat?", "Часть производителей ремонтировать RunFlat не советует, часть просит сначала обратиться к ним. Смотрите документы на свою модель: чаще такую шину меняют."],
    ["Нужно ли записываться?", "Нет. Точки работают ежедневно с 9:00 до 20:00, машины обслуживаем в порядке живой очереди."],
  ];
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
        <h1>Ремонт шин и проколов в Санкт-Петербурге</h1>
        <p className="lead">Поймали саморез или колесо спускает — приезжайте на точку, мастер осмотрит шину.{plug ? ` Жгут без снятия колеса — ${plug} ₽.` : ""}</p>
        <div className="row" style={{ marginTop: 24 }}><Link className="btn btn-primary" href="/tochki/">Адреса и часы работы</Link><CallbackButton label="Перезвоните мне" /></div>
      </section>

      <section className="section-tight grid-2">
        {hole.length > 0 && <div>
          <h2>Ремонт прокола: цены</h2>
          {table(hole)}
          <p className="small muted" style={{ marginTop: 8 }}>Снятие колеса, монтаж шины и балансировка — отдельные строки <Link href="/shinomontazh/ceny/">прайса шиномонтажа</Link>.</p>
        </div>}
        {leak.length > 0 && <div>
          <h2>Спускает, а прокола нет</h2>
          {table(leak)}
          <p className="small muted" style={{ marginTop: 8 }}>Диск погнут — смотрите <Link href="/shinomontazh/remont-diskov/">цены на правку</Link>.</p>
        </div>}
      </section>

      <section className="section-tight prose">
        <h2>Что ремонтируют, а что меняют</h2>
        <table className="t">
          <thead><tr><th>Повреждение</th><th>Что делать</th></tr></thead>
          <tbody>
            <tr><td>Небольшой прокол протектора</td><td>Обычно ремонтируют</td></tr>
            <tr><td>Прокол или порез сбоку, у плеча шины</td><td>Меняют</td></tr>
            <tr><td>Вздутие («грыжа») или виден корд</td><td>Меняют, ездить нельзя</td></tr>
            <tr><td>Проехали на спущенной</td><td>Решают после осмотра изнутри</td></tr>
          </tbody>
        </table>
        <p>Саморез в протекторе не вытаскивайте, если колесо держит воздух: он частично закрывает отверстие. Подкачайте шину и медленно доезжайте до точки.</p>
        <p>Если шину уже не спасти, подберите такую же <Link href="/shiny/">в каталоге</Link>. Монтаж — в день покупки.</p>
      </section>

      <section className="section-tight">
        <h2>Куда приехать</h2>
        <div className="grid-3">{points.map((x) => <div key={x.id} className="card"><Link href={`/shinomontazh/${x.slug}/`}><b>{x.name}</b></Link><div className="small muted">{x.address} · {x.hours}</div></div>)}</div>
      </section>

      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
        <p><Link href="/voprosy/pochemu-spuskaet-koleso/">Почему спускает колесо: все причины →</Link></p>
        <p><Link href="/voprosy/bokovoy-porez-shiny/">Боковой порез: можно ли ездить →</Link></p>
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Service", name: "Ремонт шин и проколов", areaServed: "Санкт-Петербург", url: `${SITE.url}${PATH}`, provider: { "@type": "Organization", name: SITE.name, url: SITE.url }, ...(plug && /^\d+$/.test(plug) ? { offers: { "@type": "AggregateOffer", priceCurrency: "RUB", lowPrice: Number(plug) } } : {}) }} />
    </div>
  );
}
