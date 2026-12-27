import type { Metadata } from "next";
import Link from "@/components/Link";
import CallButton from "@/components/CallButton";
import CallbackButton from "@/components/CallbackButton";
import { Crumbs } from "@/components/JsonLd";
import { filterPath, MIN_LANDING, rub, SEASON_NAME, sizesList } from "@/lib/catalog";
import { similarModels, type SeenModel } from "@/lib/models-seen";
import { ruModelName } from "@/lib/ru-names";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import { pageTexts } from "@/lib/texts/render";

// Модель была в каталоге, сейчас её нет: страница остаётся (адрес в поиске и ссылки из статей), честно говорит «нет в наличии»
// и ведёт к покупке — размеры, которые есть у других моделей, и похожие модели. Без «под заказ» и сроков поступления.

const pathOf = (m: { brandSlug: string; slug: string }) => `/shiny/${m.brandSlug}/${m.slug}/`;
const kindOf = (m: { season: SeenModel["season"]; studded: boolean | null }) =>
  m.season !== "winter" ? `${SEASON_NAME[m.season].many.toLowerCase()} шины` : m.studded === true ? "зимние шипованные шины" : m.studded === false ? "зимние нешипованные шины (липучка)" : "зимние шины";

const varsOf = (m: SeenModel) => {
  const kind = kindOf(m), ru = ruModelName(m.brandSlug, m.line);
  return { "модель": m.name, "какая": kind, "Какая": ru ? `${ru} — ${kind}` : kind[0].toUpperCase() + kind.slice(1), "suv": m.hasSuv ? "SUV" : null, "сезон": SEASON_NAME[m.season].many };
};

export async function goneMetadata(m: SeenModel): Promise<Metadata> {
  const path = pathOf(m);
  const t = await pageTexts("model", varsOf(m));
  return {
    title: fitTitle(t.s("seo.goneTitle")),
    description: fitDesc(t.s("seo.goneDesc")),
    alternates: { canonical: path },
    openGraph: og(path),
    robots: m.count < MIN_LANDING ? { index: false, follow: true } : undefined,
  };
}

export default async function GoneModelView({ m }: { m: SeenModel }) {
  const similar = similarModels(m);
  const inStock = new Set(sizesList().map((s) => s.slug));
  const sizes = m.sizes.map((label) => {
    const x = label.match(/^(\d+)\/(\d+) R(\d+)/);
    const live = x && inStock.has(`${x[1]}-${x[2]}-r${x[3]}`);
    return { label, href: live ? filterPath({ width: +x[1], profile: +x[2], diameter: +x[3] }) : null };
  });
  const base = await pageTexts("model", { ...varsOf(m), "похожие": similar.length ? similar.slice(0, 3).map((x) => `${x.name} — от ${rub(x.min)}`).join(", ") : null });
  const t = base.with({ "ответ о шипах": m.season === "winter" && m.studded !== null ? base.s(m.studded ? "gone.yes" : "gone.no") : null });
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: m.brand, href: filterPath({ brand: m.brandSlug }) }, { name: m.line }]} />
      <section className="section-tight">
        <h1>{t.r("head.h1")}</h1>
        {t.p("gone.lead", { className: "lead" })}
        <div className="row" style={{ alignItems: "center", marginTop: 16 }}>
          <Link className="btn btn-primary" href={filterPath({ season: m.season })}>{t.s("gone.stock")}</Link>
          <CallButton variant="link" label={t.s("gone.call")} />
          <CallbackButton label={t.s("gone.cb")} />
        </div>
      </section>

      {similar.length > 0 && (
        <section className="section-tight">
          <h2>{t.r("gone.similar")}</h2>
          <div className="brand-models">
            {similar.map((x) => (
              <Link key={pathOf(x)} href={pathOf(x)} className="brand-model">
                <b>{x.name}</b>
                <span className="small muted">{kindOf(x)}</span>
                <span className="num">от {rub(x.min)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section-tight">
        <h2>{t.r("gone.sizes")}</h2>
        <p className="small muted">{t.r("gone.note")}</p>
        <div className="row">{sizes.map((s) => (s.href ? <Link key={s.label} className="chip" href={s.href}>{s.label}</Link> : <span key={s.label} className="small muted">{s.label}</span>))}</div>
      </section>

      {t.on("faq") && <section className="section-tight prose">
        <h2>{t.r("faq.h2")}</h2>
        {t.faq("gone.list")}
        {t.faqLd("gone.list")}
      </section>}
    </div>
  );
}
