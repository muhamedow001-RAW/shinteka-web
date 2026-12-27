import type { Metadata } from "next";
import Link from "@/components/Link";
import CallbackButton from "@/components/CallbackButton";
import { Crumbs } from "@/components/JsonLd";
import PickBar from "@/components/PickBar";
import TireCard from "@/components/TireCard";
import { catalog, filterPath, MIN_LANDING, rub, SEASON_NAME, sizeFull, sizeLabel } from "@/lib/catalog";
import { wheelFull } from "@/lib/prices";
import { offerSeason, SEASON_CONTENT, seasonRank } from "@/lib/season";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import { getActivePoints, getPrices } from "@/lib/store";
import { pageTexts } from "@/lib/texts/render";
import type { Tire } from "@/lib/types";

// Общая страница для подборок по признаку шины: кроссоверы (SUV), лёгкогрузовые (C), RunFlat.
// Каталог меняется после обмена с TS — страница динамическая (?page). Тексты — lib/texts/pages/catalog.ts.

const PAGE_SIZE = 48;
const pageOf = (v?: string) => Math.max(1, Math.floor(Number(v)) || 1);
const plural = (n: number, one: string, few: string, many: string) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
type Props = { searchParams: Promise<{ page?: string }> };

export default function special(o: { id: "krossovery" | "legkogruzovye" | "runflat"; path: string; crumb: string; is: (t: Tire) => boolean; full?: boolean }) {
  const label = o.full ? sizeFull : sizeLabel;
  const list = () => catalog().filter(o.is).sort((a, b) => seasonRank(a.season) - seasonRank(b.season) || a.price - b.price);

  const modelsOf = (items: Tire[]) => {
    const m = new Map<string, { name: string; season: Tire["season"]; studded: boolean; min: number; cheapest: string; sizes: Set<string> }>();
    for (const t of items) {
      const k = `${t.brand} ${t.model}`;
      const x = m.get(k) ?? { name: k, season: t.season, studded: t.studded, min: t.price, cheapest: t.slug, sizes: new Set<string>() };
      if (t.price < x.min) Object.assign(x, { min: t.price, cheapest: t.slug });
      x.sizes.add(label(t));
      m.set(k, x);
    }
    return [...m.values()].sort((a, b) => a.min - b.min);
  };

  async function texts(items: Tire[]) {
    const n = modelsOf(items).length, z = new Set(items.map(label)).size;
    const r18 = wheelFull(await getPrices(), "lp", 18);
    return pageTexts(o.id, {
      "моделей": `${n} ${plural(n, "модель", "модели", "моделей")}`, "позиций": `${items.length} ${plural(items.length, "позиция", "позиции", "позиций")}`, "размерах": `${z} ${plural(z, "размере", "размерах", "размерах")}`,
      "цена": items.length ? rub(Math.min(...items.map((t) => t.price))) : null, "найдено": items.length, "монтаж R18": r18 ? rub(r18) : null,
    });
  }

  async function generateMetadata(props: Props): Promise<Metadata> {
    const items = list();
    const t = await texts(items);
    const page = pageOf((await props.searchParams).page);
    return {
      title: fitTitle(t.s(items.length ? "seo.title" : "seo.titleNone")),
      description: fitDesc(t.s(items.length ? "seo.description" : "seo.none")),
      alternates: { canonical: page > 1 ? `${o.path}?page=${page}` : o.path },
      openGraph: og(o.path),
      robots: page > 1 || items.length < MIN_LANDING ? { index: false, follow: true } : undefined,
    };
  }

  async function Page(props: Props) {
    const sp = await props.searchParams;
    const points = await getActivePoints();
    const names = Object.fromEntries(points.map((p) => [p.id, p.name]));
    const items = list();
    const t = await texts(items);
    const models = modelsOf(items);
    const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    const pageN = Math.min(pageOf(sp.page), pages);
    const shown = items.slice((pageN - 1) * PAGE_SIZE, pageN * PAGE_SIZE);
    const href = (n: number) => (n > 1 ? `${o.path}?page=${n}` : o.path);

    // популярные размеры и диаметры — по числу позиций
    const sizeCount = new Map<string, { t: Tire; n: number }>();
    for (const x of items) {
      const k = label(x);
      const c = sizeCount.get(k) ?? { t: x, n: 0 };
      c.n++;
      sizeCount.set(k, c);
    }
    const sizes = [...sizeCount.values()].sort((a, b) => b.n - a.n).slice(0, 16).map((x) => x.t);
    const diameters = Array.from(new Set(items.map((x) => x.diameter))).sort((a, b) => a - b);

    return (
      <div className="wrap">
        <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: o.crumb }]} />
        <section className="section-tight">
          <h1>{t.r("hero.h1")}</h1>
          {t.p(items.length ? "hero.lead" : "hero.none", { className: "lead" })}
          {t.p("hero.note", { className: "small muted" })}
        </section>

        {sizes.length > 0 && t.on("sizes") && (
          <section className="section-tight">
            <h2>{t.r("sizes.h2")}</h2>
            <div className="row">{sizes.map((x) => <Link key={label(x)} className="chip" href={filterPath({ width: x.width, profile: x.profile, diameter: x.diameter })}>{label(x)}</Link>)}</div>
            {diameters.length > 0 && <div className="row" style={{ marginTop: 12 }}>{diameters.map((d) => <Link key={d} className="chip" href={filterPath({ diameter: d })}>Шины R{d}</Link>)}</div>}
          </section>
        )}

        {t.on("pick") && <section className="section-tight">
          <h2>{t.r("pick.h2")}</h2>
          <div className="fbar"><PickBar season={SEASON_CONTENT[offerSeason(catalog())].slug} /></div>
        </section>}

        <section className="section-tight">
          <h2>{t.r("list.h2")}</h2>
          {shown.length ? (
            <>
              <p className="small muted">{t.r("list.note")}</p>
              <div className="grid-4">{shown.map((x) => <TireCard key={x.id} t={x} names={names} />)}</div>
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
              <p>{t.r("list.none")}</p>
              <div className="row"><Link className="btn btn-primary" href="/shiny/">{t.s("list.all")}</Link><CallbackButton label={t.s("list.cb")} /></div>
            </div>
          )}
        </section>

        {models.length > 0 && t.on("models") && (
          <section className="section-tight">
            <h2>{t.r("models.h2")}</h2>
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

        {t.on("faq") && <section className="section-tight prose">
          <h2>{t.r("faq.h2")}</h2>
          {t.faq("faq.list")}
          {t.p("faq.more")}
          {t.faqLd("faq.list")}
        </section>}
      </div>
    );
  }
  return { generateMetadata, Page };
}
