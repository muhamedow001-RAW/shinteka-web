import type { Metadata } from "next";
import Link from "next/link";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import TireCard from "@/components/TireCard";
import SizePicker from "@/components/SizePicker";
import CallbackButton from "@/components/CallbackButton";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { catalog, filterPath, isRunflat, MIN_LANDING, rub, SEASON_NAME, sizeLabel } from "@/lib/catalog";
import type { Tire } from "@/lib/types";
import { getActivePoints } from "@/lib/store";
import { FRESH_TEXT } from "@/lib/stock";
import { getPrices } from "@/lib/store";
import { wheelFull } from "@/lib/prices";

// Посадочная «Шины RunFlat»: только позиции с признаком runflat из фида Tires Sync (без догадок по названию).
// Спрос по СПб (Вордстат, 17.12): «зимние шины runflat» 83/мес, «шины runflat 225» 42, «runflat r17» 28, «r19» 24, «шипованные runflat» 23, «купить зимние шины runflat» 17.
// Каталог меняется после обмена с TS — страница динамическая (?page).

const PATH = "/shiny/runflat/";
const PAGE_SIZE = 48;
const pageOf = (v?: string) => Math.max(1, Math.floor(Number(v)) || 1);
const plural = (n: number, one: string, few: string, many: string) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
/** Текущий сезон в СПб (окт–мар — зима первой), как в каталоге */
const winterFirst = () => {
  const m = new Date(Date.now() + 3 * 3600e3).getUTCMonth();
  return m >= 9 || m <= 2;
};

type Props = { searchParams: Promise<{ page?: string }> };

function rfItems(): Tire[] {
  const wf = winterFirst();
  const rank = (t: Tire) => (t.season === "allseason" ? 1 : (t.season === "winter") === wf ? 0 : 2);
  return catalog().filter(isRunflat).sort((a, b) => rank(a) - rank(b) || a.price - b.price);
}

const modelsOf = (items: Tire[]) => {
  const m = new Map<string, { name: string; season: Tire["season"]; studded: boolean; min: number; cheapest: string; sizes: Set<string> }>();
  for (const t of items) {
    const k = `${t.brand} ${t.model}`;
    const x = m.get(k) ?? { name: k, season: t.season, studded: t.studded, min: t.price, cheapest: t.slug, sizes: new Set<string>() };
    if (t.price < x.min) Object.assign(x, { min: t.price, cheapest: t.slug });
    x.sizes.add(sizeLabel(t));
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => a.min - b.min);
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const sp = await props.searchParams;
  const items = rfItems();
  const min = items.length ? Math.min(...items.map((t) => t.price)) : 0;
  const n = modelsOf(items).length;
  const page = pageOf(sp.page);
  return {
    title: fitTitle(`Шины RunFlat (ранфлет) в СПб${min ? ` — от ${rub(min)}` : ""}`),
    description: fitDesc(
      items.length
        ? `Шины RunFlat (ранфлет) в Санкт-Петербурге: ${n} ${plural(n, "модель", "модели", "моделей")}, ${items.length} ${plural(items.length, "позиция", "позиции", "позиций")} от ${rub(min)}. Монтаж в день покупки на своих точках, оплата при получении.`
        : "Шины RunFlat (ранфлет) в Санкт-Петербурге: ассортимент обновляется каждую неделю. Монтаж в день покупки на своих точках, оплата при получении.",
    ),
    alternates: { canonical: page > 1 ? `${PATH}?page=${page}` : PATH },
    openGraph: og(PATH),
    robots: page > 1 || items.length < MIN_LANDING ? { index: false, follow: true } : undefined,
  };
}

export default async function RunflatTires(props: Props) {
  const sp = await props.searchParams;
  const points = await getActivePoints();
  const names = Object.fromEntries(points.map((p) => [p.id, p.name]));
  const items = rfItems();
  const models = modelsOf(items);
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const pageN = Math.min(pageOf(sp.page), pages);
  const shown = items.slice((pageN - 1) * PAGE_SIZE, pageN * PAGE_SIZE);
  const href = (n: number) => (n > 1 ? `${PATH}?page=${n}` : PATH);
  const min = items.length ? Math.min(...items.map((t) => t.price)) : 0;

  // популярные размеры и диаметры — по числу позиций RunFlat
  const sizeCount = new Map<string, { t: Tire; n: number }>();
  for (const t of items) {
    const k = sizeLabel(t);
    const x = sizeCount.get(k) ?? { t, n: 0 };
    x.n++;
    sizeCount.set(k, x);
  }
  const sizes = [...sizeCount.values()].sort((a, b) => b.n - a.n).slice(0, 16).map(({ t }) => t);
  const diameters = Array.from(new Set(items.map((t) => t.diameter))).sort((a, b) => a - b);

  // только проверяемые факты: маркировка производителя, табличка авто, наши подтверждённые условия
  const r18 = wheelFull(await getPrices(), "lp", 18);
  const FAQ: [string, string][] = [
    ["Что такое шины RunFlat?", "Шины с усиленной боковиной: после прокола она удерживает машину, и можно доехать до шиномонтажа. Ограничения по скорости и расстоянию без давления у каждой модели свои — их указывают производитель шины и руководство по эксплуатации автомобиля."],
    ["Как понять, что шина в каталоге — RunFlat?", "На этой странице только шины, которые отмечены как RunFlat в данных поставщика. В карточке каждой шины есть строка «RunFlat: Да», а на самой шине обозначение указано на боковине."],
    ["Можно ли ставить RunFlat на любую машину?", "По размеру — да, но нужна система контроля давления в шинах: без воздуха RunFlat едет почти как обычная, и прокол легко не заметить. На одной оси шины должны быть одинаковыми. Подробнее — в статье ниже."],
    ["Сколько стоит монтаж RunFlat?", `Монтаж RunFlat считается по отдельной колонке прайса — вместе с низким профилем и внедорожными шинами${r18 ? `, например полный шиномонтаж R18 — ${rub(r18)} за колесо` : ""}. В корзине эта цена подставляется сама, монтаж — в день покупки на наших точках, оплата при получении.`],
  ];

  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "RunFlat" }]} />
      <section className="section-tight">
        <h1>Шины RunFlat (ранфлет)</h1>
        <p className="lead">
          Шины с усиленной боковиной, на которых после прокола можно доехать до шиномонтажа.
          {items.length ? ` Сейчас в наличии ${models.length} ${plural(models.length, "модель", "модели", "моделей")} в ${sizeCount.size} ${plural(sizeCount.size, "размере", "размерах", "размерах")}, цены от ${rub(min)} за шину.` : " Ассортимент обновляется каждую неделю."}
        </p>
        <p className="small muted">Монтаж в день покупки на своих точках, оплата при получении. {FRESH_TEXT}</p>
      </section>

      {sizes.length > 0 && (
        <section className="section-tight">
          <h2>Размеры шин RunFlat в наличии</h2>
          <div className="row">{sizes.map((t) => <Link key={sizeLabel(t)} className="chip" href={filterPath({ width: t.width, profile: t.profile, diameter: t.diameter })}>{sizeLabel(t)}</Link>)}</div>
          {diameters.length > 0 && <div className="row" style={{ marginTop: 12 }}>{diameters.map((d) => <Link key={d} className="chip" href={filterPath({ diameter: d })}>Шины R{d}</Link>)}</div>}
        </section>
      )}

      <section className="section-tight">
        <h2>Подобрать по размеру</h2>
        <SizePicker />
      </section>

      <section className="section-tight">
        <h2>Шины RunFlat в наличии</h2>
        {shown.length ? (
          <>
            <p className="small muted">Найдено: {items.length}. Сначала — шины текущего сезона, от дешёвых.</p>
            <div className="grid-4">{shown.map((t) => <TireCard key={t.id} t={t} names={names} />)}</div>
            {pages > 1 && (
              <nav className="pager" aria-label="Страницы">
                {pageN > 1 && <Link href={href(pageN - 1)} rel="prev">← Назад</Link>}
                {Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - pageN) <= 2).map((n, i, arr) => (
                  <span key={n}>{i > 0 && n - arr[i - 1] > 1 && <span className="muted">… </span>}{n === pageN ? <b aria-current="page">{n}</b> : <Link href={href(n)}>{n}</Link>}</span>
                ))}
                {pageN < pages && <Link href={href(pageN + 1)} rel="next">Дальше →</Link>}
              </nav>
            )}
          </>
        ) : (
          <div className="panel">
            <p>Сейчас шин RunFlat в наличии нет — ассортимент обновляется каждую неделю.</p>
            <div className="row"><Link className="btn btn-primary" href="/shiny/">Весь каталог</Link><CallbackButton label="Перезвоните мне" /></div>
          </div>
        )}
      </section>

      {models.length > 0 && (
        <section className="section-tight">
          <h2>Модели RunFlat в каталоге</h2>
          <div className="brand-models">
            {models.map((m) => (
              <Link key={m.name} href={`/shina/${m.cheapest}/`} className="brand-model">
                <b>{m.name}</b>
                <span className="small muted">{SEASON_NAME[m.season].many.toLowerCase()}{m.season === "winter" ? (m.studded ? " · шипы" : " · липучка") : ""} · {m.sizes.size} {plural(m.sizes.size, "размер", "размера", "размеров")}</span>
                <span className="num">от {rub(m.min)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
        <p>
          Подробнее — в статьях <Link href="/voprosy/chto-takoe-runflat/">«Что такое шины RunFlat и можно ли ставить их на любой автомобиль»</Link> и <Link href="/voprosy/mozhno-li-ezdit-na-spushchennom-kolese/">«Можно ли ездить на спущенном колесе»</Link>. Цены на монтаж — в <Link href="/shinomontazh/ceny/">прайсе шиномонтажа</Link>.
        </p>
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </div>
  );
}
