import { ShMark } from "@/components/Logo";
import { og } from "@/lib/seo";
import CallButton from "@/components/CallButton";
import CallbackButton from "@/components/CallbackButton";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import TireCard from "@/components/TireCard";
import { Crumbs } from "@/components/JsonLd";
import { brandsInStock, canonicalPath, filterPath, popularSizes, rub, sizeLabel } from "@/lib/catalog";
import { absentBrandFor, brandLandingFor, carLandingFor, foundModels, landingFor, modelLandingFor, parseBrand, renamed, searchText } from "./parse";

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
  // карточки — в том же порядке, что модели: сначала то, что искали
  const cards = models.flatMap((m) => m.items).slice(0, MAX);
  const popular = popularSizes().slice(0, 8);

  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Поиск" }]} />
      <section className="section-tight">
        <h1>{q ? <>Поиск: «{q}»</> : "Поиск шин"}</h1>
        {brand && <p className="lead">Такой модели в наличии нет. Вот все шины {brand.name}, которые есть сейчас.</p>}
        {q && !brand && found.length > 0 && <p className="lead">Найдено: {found.length}{found.length > MAX ? `, показаны первые ${MAX}` : ""}.</p>}
        {was && found.length > 0 && <p>{was.was} в России теперь выпускают под названием {was.now} — показываем эти шины. <Link href="/blog/kak-teper-nazyvayutsya-shiny-nokian/">Что во что переименовали</Link></p>}
        <form action="/poisk/" role="search" className="row" style={{ marginTop: 16, maxWidth: 560 }}>
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="poisk-q">Размер, бренд или модель</label>
            <input id="poisk-q" name="q" defaultValue={q} placeholder="Например, 205/55 R16 или Cordiant" maxLength={100} />
          </div>
          <button className="btn btn-secondary" type="submit" style={{ alignSelf: "flex-end" }}>Найти</button>
        </form>
      </section>

      {found.length > 0 ? (
        <>
          <section className="section-tight" aria-labelledby="poisk-models">
            <h2 id="poisk-models">{models.length > 1 ? "Модели" : "Модель"}</h2>
            <div className="brand-models">
              {models.slice(0, 12).map((m) => (
                <Link key={`${m.brandSlug}/${m.slug}`} href={`/shiny/${m.brandSlug}/${m.slug}/`} className="brand-model">
                  <b>{m.name}</b>
                  <span className="small muted">размеров: {new Set(m.items.map((t) => sizeLabel(t))).size}{m.studded === true ? " · шипы" : m.studded === false && m.season === "winter" ? " · липучка" : ""}</span>
                  <span className="num">от {rub(m.min)}</span>
                </Link>
              ))}
            </div>
            <p className="small muted" style={{ marginTop: 12 }}>Знаете размер? Допишите его в строку поиска, например «205/55 R16», — останутся шины только этого размера.</p>
          </section>
          <h2>Шины в наличии</h2>
          <div className="grid-4">{cards.map((t) => <TireCard key={t.id} t={t} />)}</div>
        </>
      ) : (
        <div className="advice">
          <span className="advice-ic" aria-hidden="true"><ShMark size={30} /></span>
          <div>
            <h3>{q ? "Ничего не нашлось" : "Что ищем?"}</h3>
            <p className="muted">
              Проще всего искать по размеру — он написан на боковине шины, например <b>205/55 R16</b>. Подойдут и записи «205 55 16», «205-55-16». Можно добавить сезон: «зимние 205/55 R16».
            </p>
            <div className="row" style={{ alignItems: "center" }}><span className="muted">Не нашли нужное?</span><CallButton variant="link" label="Спросить по телефону" /><CallbackButton label="Перезвоните мне" /></div>
          </div>
        </div>
      )}

      <section className="section-tight">
        <h2>Популярные размеры</h2>
        <div className="row">{popular.map((s) => <Link key={s.slug} className="chip" href={canonicalPath({ width: s.width, profile: s.profile, diameter: s.diameter })}>{sizeLabel(s)}</Link>)}</div>
        <h2 style={{ marginTop: 32 }}>Бренды</h2>
        <div className="row">{brandsInStock().map((b) => <Link key={b.slug} className="chip" href={filterPath({ brand: b.slug })}>{b.name}</Link>)}</div>
        <p style={{ marginTop: 24 }}><Link href="/shiny/">Весь каталог шин →</Link></p>
      </section>
    </div>
  );
}
