import { ShMark } from "@/components/Logo";
import { og } from "@/lib/seo";
import { pageTexts } from "@/lib/texts/render";
import CallButton from "@/components/CallButton";
import CallbackButton from "@/components/CallbackButton";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import TireCard from "@/components/TireCard";
import { Crumbs } from "@/components/JsonLd";
import SizeRows from "@/components/SizeRows";
import { brandsInStock, canonicalPath, filterPath, isLightTruck, popularSizes, rub, sizeLabel, totalQty } from "@/lib/catalog";
import { absentBrandFor, brandLandingFor, carLandingFor, foundModels, foundSizes, landingFor, modelLandingFor, parseBrand, parsePartial, renamed, saidFilter, searchText } from "./parse";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

const query = async (p: Props) => {
  const q = (await p.searchParams).q;
  return (Array.isArray(q) ? q[0] : q ?? "").slice(0, 100).trim();
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const q = await query(props);
  return {
    title: q ? `Поиск: ${q}` : "Поиск шин по размеру и модели",
    description: "Поиск шин в Шинтеке по размеру (205/55 R16), бренду или модели.",
    alternates: { canonical: "/poisk/" }, openGraph: og("/poisk/"),
    // страницы поиска не индексируем
    robots: { index: false, follow: true },
  };
}

const MAX = 48;

export default async function Poisk(props: Props) {
  const q = await query(props);
  // одна модель → её страница; размер → сразу на посадочную (там фильтры, цены и FAQ)
  const was = q ? renamed(q) : null;
  // прежнее название модели («хакапелита 9») — остаёмся на поиске: там объяснение, что во что переименовали
  const landing = q ? (was ? null : modelLandingFor(q)) ?? carLandingFor(q) ?? landingFor(q) ?? brandLandingFor(q) : null;
  if (landing) redirect(landing);

  const exact = q ? searchText(q) : [];
  // бренд узнали, а модель нет (опечатка) — показываем все модели бренда, а не пустую страницу
  const absent = q && !exact.length ? absentBrandFor(q) : null;
  if (absent) redirect(absent); // бренд есть на сайте, но не в наличии — его страница
  const brand = q && !exact.length ? brandsInStock().find((b) => b.slug === parseBrand(q)) : undefined;
  const found = brand ? searchText(brand.slug) : exact;
  const models = foundModels(found);
  // «шины 215», «225 r17» — сначала выбор размера: у каждого своя страница с ценами
  const sizes = q && exact.length && parsePartial(q) ? foundSizes(exact) : [];
  const said = sizes.length ? saidFilter(q) : {};
  // карточки — в том же порядке, что модели: сначала то, что искали
  const cards = models.flatMap((m) => m.items).slice(0, MAX);
  const popular = popularSizes().slice(0, 8);
  const t = await pageTexts("poisk", { "запрос": q, "бренд": brand?.name ?? "", "найдено": found.length, "было": was?.was ?? "", "стало": was?.now ?? "" });

  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Поиск" }]} />
      <section className="section-tight">
        <h1>{t.r(q ? "head.h1q" : "head.h1")}</h1>
        {brand && t.p("head.brand", { className: "lead" })}
        {q && !brand && found.length > 0 && <p className="lead">Найдено: {found.length}{found.length > MAX ? `, показаны первые ${MAX}` : ""}.</p>}
        {was && found.length > 0 && t.p("head.was")}
        <form action="/poisk/" role="search" className="row" style={{ marginTop: 16, maxWidth: 560 }}>
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="poisk-q">{t.s("head.field")}</label>
            <input id="poisk-q" name="q" defaultValue={q} placeholder={t.s("head.hint")} maxLength={100} />
          </div>
          <button className="btn btn-secondary" type="submit" style={{ alignSelf: "flex-end" }}>{t.s("head.btn")}</button>
        </form>
      </section>

      {found.length > 0 ? (
        <>
          {sizes.length > 0 && (
            <section className="section-tight" aria-labelledby="poisk-sizes">
              <h2 id="poisk-sizes">{t.r("found.sizes")}</h2>
              <SizeRows label={t.s("found.sizes")} rows={sizes.map((s) => {
                const full = s.items.filter((x) => totalQty(x) >= 4).map((x) => x.price);
                return {
                  key: s.slug, href: canonicalPath({ ...said, width: s.width, profile: s.profile, diameter: s.diameter }),
                  label: sizeLabel(s) + (s.items.every(isLightTruck) ? "C" : ""), note: `моделей: ${s.models}`, price: `от ${rub(s.min)}`,
                  sum: full.length ? `4 шт от ${rub(Math.min(...full) * 4)}` : "меньше 4 шт",
                };
              })} />
            </section>
          )}
          <section className="section-tight" aria-labelledby="poisk-models">
            <h2 id="poisk-models">{models.length > 1 ? "Модели" : "Модель"}</h2>
            <div className="brand-models">
              {models.slice(0, 12).map((m) => (
                <Link key={`${m.brandSlug}/${m.slug}`} href={`/shiny/${m.brandSlug}/${m.slug}/`} className="brand-model">
                  <b>{m.name}</b>
                  <span className="small muted">размеров: {new Set(m.items.map((x) => sizeLabel(x))).size}{m.studded === true ? " · шипы" : m.studded === false && m.season === "winter" ? " · липучка" : ""}</span>
                  <span className="num">от {rub(m.min)}</span>
                </Link>
              ))}
            </div>
            {t.p("found.note", { className: "small muted", style: { marginTop: 12 } })}
          </section>
          <h2>{t.r("found.h2")}</h2>
          <div className="grid-4">{cards.map((x) => <TireCard key={x.id} t={x} />)}</div>
        </>
      ) : (
        <div className="advice">
          <span className="advice-ic" aria-hidden="true"><ShMark size={30} /></span>
          <div>
            <h3>{t.r(q ? "none.h3" : "none.h3empty")}</h3>
            {t.p("none.text", { className: "muted" })}
            <div className="row" style={{ alignItems: "center" }}><span className="muted">{t.r("none.ask")}</span><CallButton variant="link" label={t.s("none.call")} /><CallbackButton label={t.s("none.cb")} /></div>
          </div>
        </div>
      )}

      <section className="section-tight">
        <h2>{t.r("end.sizes")}</h2>
        <div className="row">{popular.map((s) => <Link key={s.slug} className="chip" href={canonicalPath({ width: s.width, profile: s.profile, diameter: s.diameter })}>{sizeLabel(s)}</Link>)}</div>
        <h2 style={{ marginTop: 32 }}>{t.r("end.brands")}</h2>
        <div className="row">{brandsInStock().map((b) => <Link key={b.slug} className="chip" href={filterPath({ brand: b.slug })}>{b.name}</Link>)}</div>
        <p style={{ marginTop: 24 }}><Link href="/shiny/">{t.s("end.all")}</Link></p>
      </section>
    </div>
  );
}
