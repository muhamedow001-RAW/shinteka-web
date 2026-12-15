import type { Metadata } from "next";
import Link from "next/link";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import TireCard from "@/components/TireCard";
import SizePicker from "@/components/SizePicker";
import CallbackButton from "@/components/CallbackButton";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { catalog, filterPath, isSuv, MIN_LANDING, rub, SEASON_NAME, sizeLabel } from "@/lib/catalog";
import type { Tire } from "@/lib/types";
import { getActivePoints } from "@/lib/store";
import { FRESH_TEXT } from "@/lib/stock";

// Посадочная «Шины для кроссоверов и внедорожников»: только модели, которые производитель сам выпускает в версии SUV/4x4.
// Спрос: «шины для кроссовера» ~27 тыс./мес (Вордстат, 10.12). Каталог меняется после обмена с TS — страница динамическая (?page).

const PATH = "/shiny/dlya-krossoverov/";
const PAGE_SIZE = 48;
const pageOf = (v?: string) => Math.max(1, Math.floor(Number(v)) || 1);
const plural = (n: number, one: string, few: string, many: string) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
/** Текущий сезон в СПб (окт–мар — зима первой), как в каталоге */
const winterFirst = () => {
  const m = new Date(Date.now() + 3 * 3600e3).getUTCMonth();
  return m >= 9 || m <= 2;
};

type Props = { searchParams: Promise<{ page?: string }> };

function suvItems(): Tire[] {
  const wf = winterFirst();
  const rank = (t: Tire) => (t.season === "allseason" ? 1 : (t.season === "winter") === wf ? 0 : 2);
  return catalog().filter(isSuv).sort((a, b) => rank(a) - rank(b) || a.price - b.price);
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
  const items = suvItems();
  const min = items.length ? Math.min(...items.map((t) => t.price)) : 0;
  const n = modelsOf(items).length;
  const page = pageOf(sp.page);
  return {
    title: fitTitle(`Шины для кроссоверов и внедорожников в СПб${min ? ` — от ${rub(min)}` : ""}`),
    description: fitDesc(
      items.length
        ? `Шины для кроссоверов и внедорожников (SUV) в Санкт-Петербурге: ${n} ${plural(n, "модель", "модели", "моделей")}, ${items.length} ${plural(items.length, "позиция", "позиции", "позиций")} от ${rub(min)}. Монтаж в день покупки на своих точках, оплата при получении.`
        : "Шины для кроссоверов и внедорожников (SUV) в Санкт-Петербурге: ассортимент обновляется каждую неделю. Монтаж в день покупки на своих точках, оплата при получении.",
    ),
    alternates: { canonical: page > 1 ? `${PATH}?page=${page}` : PATH },
    openGraph: og(PATH),
    robots: page > 1 || items.length < MIN_LANDING ? { index: false, follow: true } : undefined,
  };
}

export default async function SuvTires(props: Props) {
  const sp = await props.searchParams;
  const points = await getActivePoints();
  const names = Object.fromEntries(points.map((p) => [p.id, p.name]));
  const items = suvItems();
  const models = modelsOf(items);
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const pageN = Math.min(pageOf(sp.page), pages);
  const shown = items.slice((pageN - 1) * PAGE_SIZE, pageN * PAGE_SIZE);
  const href = (n: number) => (n > 1 ? `${PATH}?page=${n}` : PATH);
  const min = items.length ? Math.min(...items.map((t) => t.price)) : 0;

  // популярные размеры и диаметры — по числу позиций SUV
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
  const FAQ: [string, string][] = [
    ["Как понять, что шина для кроссовера или внедорожника?", "Производитель указывает это в названии модели — буквами SUV (иногда 4x4), например Ikon Autograph Ice 9 SUV. На этой странице собраны только такие модели."],
    ["Какой размер нужен моему кроссоверу?", "Размеры, допустимые для автомобиля, указаны на табличке в проёме водительской двери, на лючке бензобака или в руководстве по эксплуатации. Текущий размер написан на боковине шины, например 225/60 R17."],
    ["На что смотреть, кроме размера?", "На индексы нагрузки и скорости: они должны быть не ниже указанных производителем автомобиля. Индексы стоят после размера, например 102T — расшифровка есть в карточке каждой шины."],
    ["Можно ли поставить шины сразу после покупки?", "Да, монтаж — в день покупки на наших точках. Выберите точку в корзине: сумма «шины + монтаж» видна сразу. Оплата при получении."],
  ];

  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "Для кроссоверов и внедорожников" }]} />
      <section className="section-tight">
        <h1>Шины для кроссоверов и внедорожников</h1>
        <p className="lead">
          Модели, которые производитель выпускает в версии SUV — для кроссоверов и внедорожников.
          {items.length ? ` Сейчас в наличии ${models.length} ${plural(models.length, "модель", "модели", "моделей")} в ${sizeCount.size} ${plural(sizeCount.size, "размере", "размерах", "размерах")}, цены от ${rub(min)} за шину.` : " Ассортимент обновляется каждую неделю."}
        </p>
        <p className="small muted">Монтаж в день покупки на своих точках, оплата при получении. {FRESH_TEXT}</p>
      </section>

      {sizes.length > 0 && (
        <section className="section-tight">
          <h2>Популярные размеры шин для кроссоверов</h2>
          <div className="row">{sizes.map((t) => <Link key={sizeLabel(t)} className="chip" href={filterPath({ width: t.width, profile: t.profile, diameter: t.diameter })}>{sizeLabel(t)}</Link>)}</div>
          {diameters.length > 0 && <div className="row" style={{ marginTop: 12 }}>{diameters.map((d) => <Link key={d} className="chip" href={filterPath({ diameter: d })}>Шины R{d}</Link>)}</div>}
        </section>
      )}

      <section className="section-tight">
        <h2>Подобрать по размеру</h2>
        <SizePicker />
      </section>

      <section className="section-tight">
        <h2>Шины SUV в наличии</h2>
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
            <p>Сейчас шин SUV в наличии нет — ассортимент обновляется каждую неделю.</p>
            <div className="row"><Link className="btn btn-primary" href="/shiny/">Весь каталог</Link><CallbackButton label="Перезвоните мне" /></div>
          </div>
        )}
      </section>

      {models.length > 0 && (
        <section className="section-tight">
          <h2>Модели SUV в каталоге</h2>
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
          Подробнее о выборе — в статье <Link href="/blog/kak-vybrat-shiny-dlya-krossovera/">«Шины для кроссовера: как выбрать зимние и летние»</Link>. Цены на монтаж — в <Link href="/shinomontazh/ceny/">прайсе шиномонтажа</Link>.
        </p>
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </div>
  );
}
