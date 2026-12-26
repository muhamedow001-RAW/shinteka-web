import type { Metadata } from "next";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import CallButton from "@/components/CallButton";
import CallbackButton from "@/components/CallbackButton";
import Link from "@/components/Link";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import SizePicker from "@/components/SizePicker";
import PickBar from "@/components/PickBar";
import Drop from "@/components/Drop";
import { offerSeason, SEASON_CONTENT, seasonRank } from "@/lib/season";
import TireCard from "@/components/TireCard";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { allBrands, brandsInStock, catalog, SEASON_NAME, sizesList, applyFilter, canonicalPath, filterPath, rubberTitle, isLightTruck, listingTitle, parseSegments, rub, sizeLabel, totalQty, type Filter } from "@/lib/catalog";
import type { Tire } from "@/lib/types";
import { SITE } from "@/lib/site";
import { getActivePoints, getBrandTexts, getPrices } from "@/lib/store";
import { setFull } from "@/lib/prices";
import { brandKey, brandQuick, brandQuickNoStock, brandSummary } from "@/lib/brands";
import { ShMark } from "@/components/Logo";
import BrandLogo from "@/components/BrandLogo";
import { FRESH_TEXT } from "@/lib/stock";
import { brandModels, findModel, lineOf, modelAtDiameter, modelPath, type ModelLine } from "@/lib/models";
import { landingKept, otherSeason } from "@/lib/landings-seen";
import { isSeasonRoot, landingIndexable, landingLink } from "@/lib/landing-link";
import { goneModel } from "@/lib/models-seen";
import { RU_BRANDS, ruBrand } from "@/lib/ru-names";
import ModelView, { modelMetadata } from "./ModelView";
import SummerGuide from "./SummerGuide";
import SetPrices from "./SetPrices";
import { CARS_PATH, carPath, carsWithSize } from "@/lib/cars";
import GoneModelView, { goneMetadata } from "./GoneModelView";

const STORE_TEXT = "Шины со склада готовим к выдаче за 1–2 дня и бесплатно привозим на точку, монтаж — на точках в СПб и Янино.";

type Props = { params: Promise<{ slug?: string[] }>; searchParams: Promise<{ sort?: string; tochka?: string; komplekt?: string; page?: string }> };

/** Шин на странице листинга: с настоящим каталогом (тысячи позиций) — постранично */
const PAGE_SIZE = 48;
const pageOf = (v?: string) => Math.max(1, Math.floor(Number(v)) || 1);

/** /shiny/<бренд>/<модель>/ — страница модели (бренд в наличии + слаг модели из каталога);
 *  /shiny/<бренд>/<модель>/r18/ — та же модель одного диаметра */
async function modelOf(props: Props): Promise<{ m: ModelLine; full?: ModelLine; d?: number } | null> {
  const { slug = [] } = await props.params;
  if ((slug.length !== 2 && slug.length !== 3) || !brandsInStock().some((b) => b.slug === slug[0])) return null;
  const m = findModel(catalog(), slug[0], slug[1]);
  if (!m) return null;
  if (slug.length === 2) return { m };
  const d = /^r(\d{2})$/.exec(slug[2]);
  if (!d) return null;
  const md = modelAtDiameter(m, Number(d[1]));
  // диаметр модели закончился — временно на страницу модели (может вернуться с поставкой)
  if (!md) redirect(`/shiny/${m.brandSlug}/${m.slug}/`);
  return { m: md, full: m, d: Number(d[1]) };
}

/** Модель была в каталоге, но сейчас её нет — страница остаётся (lib/models-seen.ts) */
async function goneOf(props: Props) {
  const { slug = [] } = await props.params;
  return slug.length === 2 ? goneModel(slug[0], slug[1]) : null;
}

/** Такие размеры бывают. Остальное («999/99 R99») — 404, иначе адресов, отвечающих «нет в наличии», было бы бесконечно много */
const realSize = (f: Filter) =>
  (!f.width || (f.width >= 125 && f.width <= 395 && f.width % 5 === 0)) && (!f.profile || (f.profile >= 25 && f.profile <= 95 && f.profile % 5 === 0)) && (!f.diameter || (f.diameter >= 12 && f.diameter <= 24));

async function resolve(props: Props) {
  const { slug = [] } = await props.params;
  const f = parseSegments(slug);
  if (!f || !realSize(f)) notFound();
  // канонический порядок сегментов: /shiny/<сезон>/<бренд>/<шипы>/<размер>/
  const canonical = filterPath(f);
  const path = `/shiny/${slug.join("/")}${slug.length ? "/" : ""}`;
  // любой другой порядок сегментов → 301 на канонический (как у shinservice; research §5 п.2)
  if (path !== canonical) permanentRedirect(canonical);
  return { f, canonical, items: applyFilter(f) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const model = await modelOf(props);
  if (model) return modelMetadata(model.m, model.full, model.d);
  const gone = await goneOf(props);
  if (gone) return goneMetadata(gone);
  const { f, canonical, items } = await resolve(props);
  const sp = await props.searchParams;
  const title = titleOf(f, items);
  const min = items.length ? Math.min(...items.map((t) => t.price)) : 0;
  // тот же набор шин, что на другой странице, → canonical на неё (lib/catalog.ts, canonicalFilter)
  const canon = canonicalPath(f);
  // «резина» и «16 радиус» — так ищут; в title остаются «шины»
  const alt = f.width ? ` (резина ${f.width} ${f.profile} ${f.diameter})` : f.diameter ? ` (резина на ${f.diameter} радиус)` : f.brand ? "" : " и резина";
  // бренд без наличия: страница с описанием (индексируем, если описание есть)
  if (f.brand && !items.length && !f.season && !f.width && !f.diameter && f.studded === undefined) {
    const texts = await getBrandTexts();
    const bt = texts[brandKey(f.brand, texts)];
    return {
      title: fitTitle(`${title} — бренд, модели и наличие в СПб`),
      description: fitDesc(`${title}: ${bt?.tagline || "что за бренд"} Наличие в Шинтеке, заказ на сайте, монтаж в день покупки на своих точках, оплата при получении.`),
      alternates: { canonical }, openGraph: og(canonical),
      robots: bt?.about && !(sp.sort || sp.tochka || sp.komplekt) ? undefined : { index: false, follow: true },
    };
  }
  // корневая страница бренда в наличии: короткая характеристика бренда первой в описании — в ней прежние имена
  // (Ikon — «бывший Nokian Tyres»), по которым ищут (владелец 16.12)
  const brandRoot = f.brand && !f.season && !f.width && !f.diameter && f.studded === undefined;
  const tagline = brandRoot && items.length ? (await getBrandTexts())[brandKey(f.brand!, await getBrandTexts())]?.tagline : "";
  const isRoot = canonical === "/shiny/";
  const count = `${modelsCount(items)} ${plural(modelsCount(items), "модель", "модели", "моделей")}`;
  return {
    title: fitTitle(
      isRoot && min ? `Купить шины в СПб — от ${rub(min)}, каталог с ценами`
      : !items.length && (isSeasonRoot(f) || landingKept(f)) ? `${title} в СПб — размеры и цены на монтаж`
      : `${title}${brandRoot && ruBrand(f.brand!) ? ` (${ruBrand(f.brand!)})` : ""} купить в СПб${min ? ` — от ${rub(min)}, ${count}` : " с установкой"}`,
    ),
    description: fitDesc(
      tagline
        ? `${title}: ${tagline} В наличии ${count}${min ? ` от ${rub(min)}` : ""}, монтаж в день покупки, оплата при получении.`
        : items.length
        ? `${title}${alt} в Санкт-Петербурге: ${count} от ${rub(min)} за шину. Монтаж в день покупки на своих точках, оплата при получении.`
        : f.season === "summer" && isSeasonRoot(f)
        ? "Летние шины и резина в Санкт-Петербурге: ходовые размеры R14–R18, цены на переобувку, когда ставить и как выбрать. Со своими шинами цена монтажа та же."
        : `${title}${alt} в Санкт-Петербурге: ассортимент обновляется каждую неделю. Монтаж в день покупки на своих точках, оплата при получении.`,
    ),
    alternates: { canonical: pageOf(sp.page) > 1 ? `${canonical}?page=${pageOf(sp.page)}` : canon }, openGraph: og(pageOf(sp.page) > 1 ? canonical : canon),
    // фильтры с параметрами, страницы 2+ и тонкие посадочные не индексируем (ссылки с них — обходим).
    // Корневые «Зимние шины» и «Летние шины» индексируем всегда, даже вне сезона: иначе к весне страница начинает с нуля.
    robots: sp.sort || sp.tochka || sp.komplekt || pageOf(sp.page) > 1 || (canon === canonical && !landingIndexable(f)) ? { index: false, follow: true } : undefined,
  };
}

/** «Липучка» — так ищут нешипованные; в заголовок — на общей странице, без бренда и размера */
const titleOf = (f: Filter, items: Tire[]) => listingTitle(f, items) + (f.studded === false && f.season === "winter" && !f.brand && !f.width && !f.diameter ? " (липучка)" : "");

/** Число разных моделей (одна модель в нескольких размерах — одна) */
const modelsCount = (items: Tire[]) => new Set(items.map((t) => `${t.brand} ${lineOf(t.model)}`)).size;

const plural = (n: number, one: string, few: string, many: string) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);

function sortItems(items: Tire[], sort?: string) {
  const s = [...items];
  if (!sort) {
    // в одном размере легковые — раньше лёгкогрузовых (C): их ищут реже и ставят на другие машины
    const c = (t: Tire) => (isLightTruck(t) ? 1 : 0);
    return s.sort((a, b) => seasonRank(a.season) - seasonRank(b.season) || c(a) - c(b) || a.price - b.price);
  }
  if (sort === "price-desc") return s.sort((a, b) => b.price - a.price);
  return s.sort((a, b) => a.price - b.price);
}

export default async function Listing(props: Props) {
  const model = await modelOf(props);
  if (model) return <ModelView m={model.m} full={model.full} d={model.d} />;
  const gone = await goneOf(props);
  if (gone) return <GoneModelView m={gone} />;
  const { f, canonical, items } = await resolve(props);
  const sp = await props.searchParams;
  const [points, texts, prices] = await Promise.all([getActivePoints(), getBrandTexts(), getPrices()]);
  // страница бренда: бренд без размера и диаметра (сезон/шипы — вкладки бренда)
  const isBrand = !!f.brand && !f.width && !f.diameter;
  const bs = isBrand ? brandSummary(catalog(), f.brand!) : null;
  const bt = isBrand ? texts[brandKey(f.brand!, texts)] : undefined;
  const names = Object.fromEntries(points.map((p) => [p.id, p.name]));
  // бренд из списка сайта, которого сейчас нет в наличии
  const noStockBrand = isBrand && !bs && !f.season && f.studded === undefined ? allBrands().find((b) => b.slug === f.brand) : undefined;
  if (noStockBrand) {
    const nt = texts[brandKey(noStockBrand.slug, texts)];
    const nq = brandQuickNoStock(noStockBrand.name, nt?.about, points.map((p) => p.name));
    const others = brandsInStock().filter((b) => b.slug !== noStockBrand.slug).slice(0, 8);
    return (
      <div className="wrap">
        <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "Бренды", href: "/brendy/" }, { name: noStockBrand.name }]} />
        <section className="section-tight brand-hero">
          <div>
            <BrandLogo slug={noStockBrand.slug} name={noStockBrand.name} height={36} />
            <h1>Шины {noStockBrand.name}</h1>
            {nt?.tagline && <p className="lead">{nt.tagline}</p>}
            {nt?.about && nt.about.split(/\n{2,}/).map((p, i) => <p key={i} className="brand-about">{p}</p>)}
          </div>
          <div className="brand-card" aria-label={`${noStockBrand.name}: наличие`}>
            <div className="brand-name"><span className="logo-sh"><ShMark size={18} /></span>{noStockBrand.name}</div>
            <p className="small" style={{ color: "#cbd2d9", margin: "0 0 16px" }}>Сейчас нет в наличии — ассортимент обновляется каждую неделю.</p>
            <div className="row"><Link className="btn btn-primary" href="/shiny/">Шины в наличии</Link><CallButton variant="link" label="Уточнить наличие" /><CallbackButton label="Перезвоните мне" /></div>
          </div>
        </section>
        <section className="section-tight brand-quick" aria-labelledby="brand-quick-h">
          <h2 id="brand-quick-h">Коротко о {noStockBrand.name}</h2>
          <dl>{nq.map((x) => <div key={x.q}><dt>{x.q}</dt><dd>{x.a}</dd></div>)}</dl>
          <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: nq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) }} />
        </section>
        <section className="section-tight">
          <h2>Подобрать шины по размеру</h2>
          <SizePicker initial={{ season: SEASON_CONTENT[offerSeason(catalog())].slug }} />
        </section>
        {others.length > 0 && (
          <section className="section-tight">
            <h2>Бренды в наличии</h2>
            <div className="row">{others.map((b) => <Link key={b.slug} className="chip" href={filterPath({ brand: b.slug })}>{b.name}</Link>)}</div>
            <p style={{ marginTop: 12 }}><Link href="/brendy/">Все бренды →</Link></p>
          </section>
        )}
      </div>
    );
  }
  // «Коротко о бренде» — только на главной странице бренда (без сезона), чтобы не дублировать ответы
  const quick = bs && !f.season ? brandQuick(bs, bt?.about, points.map((p) => p.name)) : [];
  // «забрать сегодня на точке» и «есть комплект 4 шт» — параметры (noindex), не посадочные
  const tochka = points.some((p) => p.id === sp.tochka) ? sp.tochka : undefined;
  const komplekt = sp.komplekt === "1";
  const need = komplekt ? 4 : 1;
  const filtered = items.filter((t) => (tochka ? (t.stock.find((s) => s.pointId === tochka)?.qty ?? 0) >= need : komplekt ? totalQty(t) >= 4 : true));
  const list = sortItems(filtered, sp.sort);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  if (pageOf(sp.page) > pages) notFound();
  const pageN = pageOf(sp.page);
  const shown = list.slice((pageN - 1) * PAGE_SIZE, pageN * PAGE_SIZE);
  const qs = (o: { sort?: string; tochka?: string; komplekt?: boolean; page?: number }) => {
    const q = new URLSearchParams();
    if (o.sort) q.set("sort", o.sort);
    if (o.tochka) q.set("tochka", o.tochka);
    if (o.komplekt) q.set("komplekt", "1");
    if (o.page && o.page > 1) q.set("page", String(o.page));
    const s = q.toString();
    return s ? `${canonical}?${s}` : canonical;
  };
  const title = titleOf(f, items);
  // размер, где есть и легковые, и лёгкогрузовые (C), — подсказка, чтобы не перепутать
  const nC = items.filter(isLightTruck).length;
  const mixedC = f.width && nC > 0 && nC < items.length ? nC : 0;
  const min = items.length ? Math.min(...items.map((t) => t.price)) : 0;
  const crumbs: { name: string; href?: string }[] = [{ name: "Шины", href: "/shiny/" }];
  if (f.season) crumbs.push({ name: SEASON_NAME[f.season].many, href: filterPath({ season: f.season }) });
  if (canonical !== "/shiny/" && canonical !== filterPath({ season: f.season })) crumbs.push({ name: title });

  // ссылка — сразу на главную из страниц-копий; пустые варианты не показываем
  const chip = (label: string, nf: Filter, on: boolean) => {
    if (on) return <span key={label} className="chip on" aria-current="page">{label}</span>;
    const l = landingLink(nf);
    return l && <Link key={label} className="chip" {...l}>{label}</Link>;
  };
  const base: Filter = { ...f };

  // соседние размеры для перелинковки
  const near = f.width ? sizesList().filter((s) => s.diameter === f.diameter && !(s.width === f.width && s.profile === f.profile)).slice(0, 6) : [];
  // «чем заменить»: размеры с наружным диаметром в пределах ±3% (research §5 п.5)
  const outer = (w: number, p: number, d: number) => d * 25.4 + (2 * w * p) / 100;
  const swap = f.width && f.profile && f.diameter
    ? sizesList().filter((s) => !(s.width === f.width && s.profile === f.profile && s.diameter === f.diameter))
        .map((s) => ({ ...s, diff: (outer(s.width, s.profile, s.diameter) / outer(f.width!, f.profile!, f.diameter!) - 1) * 100 }))
        .filter((s) => Math.abs(s.diff) <= 3).slice(0, 6)
    : [];

  return (
    <div className="wrap">
      <Crumbs items={crumbs} />
      {bs ? (
        <section className="section-tight brand-hero">
          <div>
            <BrandLogo slug={bs.slug} name={bs.name} height={36} />
            <h1>{title} в Санкт-Петербурге</h1>
            {bt?.tagline && <p className="lead">{bt.tagline}</p>}
            {bt?.about ? bt.about.split(/\n{2,}/).map((p, i) => <p key={i} className="brand-about">{p}</p>)
              : <p className="lead">{bs.models.length} {plural(bs.models.length, "модель", "модели", "моделей")} {bs.name} в наличии, {bs.count} {plural(bs.count, "позиция", "позиции", "позиций")} — от {rub(bs.min)} за шт. Монтаж в день покупки на наших точках.</p>}
          </div>
          <div className="brand-card" aria-label={`${bs.name} в цифрах`}>
            <div className="brand-name"><span className="logo-sh"><ShMark size={18} /></span>{bs.name}</div>
            <dl>
              {RU_BRANDS[bs.slug] && <div><dt>По-русски</dt><dd>{RU_BRANDS[bs.slug].join(", ")}</dd></div>}
              <div><dt>Моделей</dt><dd className="num">{bs.models.length}</dd></div>
              <div><dt>Цены за шт.</dt><dd className="num">{rub(bs.min)} – {rub(bs.max)}</dd></div>
              {bs.countries.length > 0 && <div><dt>Страна бренда</dt><dd>{bs.countries.join(", ")}</dd></div>}
              <div><dt>Сезоны</dt><dd>{[bs.seasons.winter && `зимние ${bs.seasons.winter}`, bs.seasons.summer && `летние ${bs.seasons.summer}`, bs.seasons.allseason && `всесезонные ${bs.seasons.allseason}`].filter(Boolean).join(" · ")}</dd></div>
            </dl>
          </div>
        </section>
      ) : (
        <section className="list-head">
          <h1>{title} в Санкт-Петербурге</h1>
          {items.length ? <p className="lead">{modelsCount(items)} {plural(modelsCount(items), "модель", "модели", "моделей")} от {rub(min)} за шину</p>
            : <p className="lead">{isSeasonRoot(f) ? `${f.season === "summer" ? "Летних" : "Зимних"} шин сейчас нет в каталоге — ассортимент обновляется каждую неделю. Оставьте размер в заявке, перезвоним и скажем по наличию.` : "Сейчас нет в наличии."} {STORE_TEXT}</p>}
          {mixedC > 0 && <p className="small muted">Из них {mixedC} {plural(mixedC, "позиция", "позиции", "позиций")} — <Link href="/shiny/legkogruzovye/">лёгкогрузовые шины C</Link> для микроавтобусов и фургонов, в карточках отмечены значком «Лёгкогрузовая».</p>}
        </section>
      )}
      {quick.length > 0 && (
        <section className="section-tight brand-quick" aria-labelledby="brand-quick-h">
          <h2 id="brand-quick-h">Коротко о {bs!.name}</h2>
          <dl>
            {quick.map((x) => <div key={x.q}><dt>{x.q}</dt><dd>{x.a}</dd></div>)}
          </dl>
          <JsonLd data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: quick.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
          }} />
        </section>
      )}
      {bs && (() => {
        // плитки бренда: сезон/шипы и диаметры — только непустые, с числом шин и ценой «от»
        const own = catalog().filter((t) => t.brandSlug === f.brand);
        const tile = (label: string, nf: Filter, sub?: string) => {
          const list = applyFilter(nf);
          if (!list.length) return null;
          const on = filterPath(nf) === canonical;
          return (
            <Link key={label} {...landingLink(nf)!} className={`brand-tile${on ? " on" : ""}`} aria-current={on ? "page" : undefined}>
              <b>{label}</b>
              <span className="small muted">{sub ?? `${list.length} ${plural(list.length, "шина", "шины", "шин")}`}</span>
              <span className="num">от {rub(Math.min(...list.map((t) => t.price)))}</span>
            </Link>
          );
        };
        const diams = [...new Set(own.map((t) => t.diameter))].sort((a, b) => a - b);
        return (
          <section className="section-tight" aria-label={`Шины ${bs.name} по сезону и диаметру`}>
            <div className="brand-tiles">
              {tile(`Все шины ${bs.name}`, { brand: f.brand })}
              {tile("Зимние шипованные", { brand: f.brand, season: "winter", studded: true })}
              {tile("Зимние нешипованные", { brand: f.brand, season: "winter", studded: false })}
              {tile("Летние", { brand: f.brand, season: "summer" })}
              {tile("Всесезонные", { brand: f.brand, season: "allseason" })}
            </div>
            {diams.length > 1 && (
              <div className="brand-diams">
                <span className="small muted">По диаметру:</span>
                {diams.map((d) => {
                  const n = own.filter((t) => t.diameter === d).length;
                  return <Link key={d} className="brand-diam" {...landingLink({ brand: f.brand, diameter: d })!}><b>R{d}</b><span className="small muted">{n}</span></Link>;
                })}
              </div>
            )}
          </section>
        );
      })()}
      <div className="fbar">
        <PickBar key={canonical} f={f} />
        <div className="fbar-row">
          {f.season === "winter" ? <>
            {chip("Все зимние", { ...base, studded: undefined }, f.studded === undefined)}
            {chip("Шипы", { ...base, studded: true }, f.studded === true)}
            {chip("Липучка", { ...base, studded: false }, f.studded === false)}
          </> : <>
            {chip("Все сезоны", { ...base, season: undefined, studded: undefined }, !f.season)}
            {chip("Зимние", { ...base, season: "winter" }, false)}
            {chip("Летние", { ...base, season: "summer" }, f.season === "summer")}
            {f.season === "allseason" && chip("Всесезонные", base, true)}
          </>}
          {items.length > 0 && <>
            <Drop key={`b${canonical}`} className={`drop${f.brand ? " on" : ""}`} label={bs?.name ?? "Бренд"}>
              {chip("Все бренды", { ...base, brand: undefined }, !f.brand)}
              {brandsInStock().map((b) => chip(b.name, { ...base, brand: b.slug }, f.brand === b.slug))}
            </Drop>
            <Drop key={`t${canonical}`} className={`drop${tochka ? " on" : ""}`} label={tochka ? `Сегодня: ${names[tochka]}` : "Забрать сегодня"}>
              <Link className={`chip${!tochka ? " on" : ""}`} href={qs({ sort: sp.sort, komplekt })} rel="nofollow">Любая точка</Link>
              {points.map((p) => <Link key={p.id} className={`chip${tochka === p.id ? " on" : ""}`} href={qs({ sort: sp.sort, tochka: p.id, komplekt })} rel="nofollow">{p.name}</Link>)}
            </Drop>
            <Link className={`chip${komplekt ? " on" : ""}`} href={qs({ sort: sp.sort, tochka, komplekt: !komplekt })} rel="nofollow">Есть комплект 4 шт</Link>
          </>}
        </div>
      </div>
      {items.length > 0 && (
        <div className="found small">
          <span className="muted">Найдено: <b>{list.length}</b>{list.length !== items.length ? ` из ${items.length}` : ""}</span>
          <nav aria-label="Сортировка">
            <span className="muted">Сначала</span>
            <Link href={qs({ tochka, komplekt })} aria-current={!sp.sort ? "page" : undefined}>дешевле</Link>
            <Link href={qs({ sort: "price-desc", tochka, komplekt })} aria-current={sp.sort ? "page" : undefined} rel="nofollow">дороже</Link>
          </nav>
        </div>
      )}
      {list.length ? (
        <>
          <div className="grid-4">{shown.map((t) => <TireCard key={t.id} t={t} names={names} />)}</div>
          {pages > 1 && (
            <nav className="pager" aria-label="Страницы">
              {pageN > 1 && <Link href={qs({ sort: sp.sort, tochka, komplekt, page: pageN - 1 })} rel="prev">← Назад</Link>}
              {Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - pageN) <= 2).map((n, i, arr) => (
                <span key={n}>{i > 0 && n - arr[i - 1] > 1 && <span className="muted">… </span>}{n === pageN ? <b aria-current="page">{n}</b> : <Link href={qs({ sort: sp.sort, tochka, komplekt, page: n })}>{n}</Link>}</span>
              ))}
              {pageN < pages && <Link href={qs({ sort: sp.sort, tochka, komplekt, page: pageN + 1 })} rel="next">Дальше →</Link>}
            </nav>
          )}
        </>
      ) : (
        <div className="panel row" style={{ gap: 24, marginTop: items.length ? undefined : 24 }}>
          <span className="advice-ic" aria-hidden="true"><ShMark size={30} /></span>
          <div>
            <h2 className="h3">{items.length ? "С такими условиями шин нет" : "Таких шин сейчас нет"}</h2>
            <div className="row" style={{ alignItems: "center" }}>{!items.length && otherSeason(f) ? <Link className="btn btn-primary" href={canonicalPath(otherSeason(f)!)}>{f.width ? sizeLabel(f as Required<Filter>) : `R${f.diameter}`} другого сезона</Link> : isSeasonRoot(f) && !items.length ? <CallbackButton variant="primary" label="Оставить размер" /> : <Link className="btn btn-primary" href="/shiny/">Весь каталог</Link>}<CallButton variant="link" label="Уточнить наличие" />{isSeasonRoot(f) && !items.length ? <Link href="/shiny/">Шины в наличии</Link> : <CallbackButton label="Перезвоните мне" />}</div>
          </div>
        </div>
      )}

      {!bs && items.length > 0 && (
        <p className="list-note">{rubberTitle(f)}{nC && !mixedC && f.width ? "C" : ""}: {modelsCount(items)} {plural(modelsCount(items), "модель", "модели", "моделей")}, {items.length} {plural(items.length, "позиция", "позиции", "позиций")} от {rub(min)} за шт. {STORE_TEXT}</p>
      )}
      {items.length > 0 && <p className="b2b-note small muted">Вы шиномонтаж или продаёте шины? Для партнёров цены ниже розничных: <Link href="/partneram/">условия и личный кабинет</Link>.</p>}

      {bs && (
        <>
          <section className="section-tight">
            <h2>Модели {bs.name}</h2>
            <div className="brand-models">
              {brandModels(catalog(), bs.slug).map((m) => (
                <Link key={m.slug} href={modelPath(bs.slug, bs.name, m.items[0].model)} className="brand-model">
                  <b>{m.name}</b>
                  <span className="small muted">{SEASON_NAME[m.season].many.toLowerCase()}{m.season === "winter" ? (m.studded === true ? " · шипы" : m.studded === false ? " · липучка" : "") : ""} · {m.items.length} {plural(m.items.length, "размер", "размера", "размеров")}</span>
                  <span className="num">от {rub(m.min)}</span>
                </Link>
              ))}
            </div>
          </section>
          <section className="section-tight">
            <h2>Размеры шин {bs.name}</h2>
            <div className="row">{bs.sizes.map((z) => <Link key={sizeLabel(z)} className="chip" {...landingLink({ brand: f.brand, width: z.width, profile: z.profile, diameter: z.diameter })!}>{bs.name} {sizeLabel(z)}</Link>)}</div>
          </section>
          <section className="section-tight prose">
            <h2>Вопросы о шинах {bs.name}</h2>
            {bs.countries.length > 0 && <details className="faq"><summary>Где производят шины {bs.name}, которые вы продаёте?</summary><p>Страна бренда {bs.name} — {bs.countries.join(", ")}. Страна, где выпущена конкретная шина, может от неё отличаться: она указана на боковине шины рядом с надписью Made in.</p></details>}
            <details className="faq"><summary>Сколько стоит купить {bs.name} с установкой?</summary><p>Шины — от {rub(bs.min)} за штуку. Монтаж комплекта считается по диаметру — <Link href="/shinomontazh/ceny/">цены на шиномонтаж</Link>; итог «шины + монтаж» видно в корзине до заказа.</p></details>
            <details className="faq"><summary>Какого года будут шины {bs.name}?</summary><p>{FRESH_TEXT}</p></details>
            <details className="faq"><summary>Как выбрать модель {bs.name}?</summary><p>Выберите сезон вкладками выше и размер в поиске — останутся только подходящие шины {bs.name}.</p></details>
          </section>
        </>
      )}

      {canonical === "/shiny/" && pageN === 1 && items.length > 0 && (
        <section className="section-tight prose">
          <h2>Как купить шины недорого</h2>
          <p>Шины в каталоге идут от самых доступных. В карточке видна цена за одну шину и за четыре, в корзине — сумма вместе с монтажом. Самовывоз с точки бесплатный: шины со склада готовим к выдаче за 1–2 дня.</p>
          <p><Link href="/blog/kak-sekonomit-na-shinah/">На чём можно сэкономить, а на чём не стоит →</Link></p>
        </section>
      )}

      {f.season === "summer" && isSeasonRoot(f) && pageN === 1 && <SummerGuide prices={prices} inStock={items.length > 0} />}

      {!items.length && f.season === "winter" && isSeasonRoot(f) && (
        <section className="section-tight prose">
          <h2>Сколько стоит переобуться</h2>
          <p>Полный шиномонтаж четырёх легковых колёс: {[15, 16, 17, 18].map((d) => `R${d} — ${rub(setFull(prices, "car", d))}`).join(", ")}. Со своими шинами цена та же. <Link href="/shinomontazh/ceny/">Все цены на шиномонтаж →</Link></p>
        </section>
      )}

      {f.diameter && pageN === 1 && !tochka && !komplekt && !sp.sort && <SetPrices f={f} title={title} items={items} prices={prices} />}

      {pageN === 1 && !f.brand && carsWithSize(f).length > 0 && (
        <section className="section-tight" aria-labelledby="size-cars">
          <h2 id="size-cars">На какие машины ставят {sizeLabel(f as Required<Filter>)}</h2>
          <p style={{ marginBottom: 12, maxWidth: "65ch" }}>Этот размер завод указывает для {carsWithSize(f).length === 1 ? "этой машины" : "этих машин"}. У одной модели бывает несколько размеров, поэтому сверьтесь с табличкой в проёме водительской двери.</p>
          <div className="row">{carsWithSize(f).map((c) => <Link key={c.slug} className="chip" href={carPath(c)}>{c.name}</Link>)}</div>
          <p style={{ marginTop: 12 }}><Link href={CARS_PATH}>Все машины →</Link></p>
        </section>
      )}

      {near.length > 0 && (
        <section className="section-tight">
          <h2>Другие размеры R{f.diameter}</h2>
          <div className="row">{near.map((s) => <Link key={s.slug} className="chip" href={filterPath({ ...f, width: s.width, profile: s.profile })}>{sizeLabel(s)}</Link>)}</div>
        </section>
      )}

      {swap.length > 0 && (
        <section className="section-tight">
          <h2>Чем заменить {sizeLabel(f as Required<Filter>)}</h2>
          <p className="small muted" style={{ marginBottom: 12 }}>Размеры с наружным диаметром в пределах ±3% — проверьте допуск по инструкции к авто или спросите нас.</p>
          <div className="row">{swap.map((s) => <Link key={s.slug} className="chip" href={filterPath({ ...f, width: s.width, profile: s.profile, diameter: s.diameter })}>{sizeLabel(s)} <span className="muted">{s.diff > 0 ? "+" : ""}{s.diff.toFixed(1)}%</span></Link>)}</div>
          <p style={{ marginTop: 12 }}><Link href={`/sovety/kalkulyator-shin/?a=${f.width}-${f.profile}-${f.diameter}&b=${swap[0].width}-${swap[0].profile}-${swap[0].diameter}`}>Сравнить размеры в шинном калькуляторе →</Link></p>
        </section>
      )}

      {f.width && (
        <section className="section-tight prose">
          <h2>Вопросы о шинах {sizeLabel(f as Required<Filter>)}</h2>
          <details className="faq"><summary>Как ещё пишут этот размер?</summary><p>{f.width}/{f.profile} R{f.diameter}, {f.width} {f.profile} {f.diameter}, {f.width}/{f.profile}/{f.diameter}: ширина {f.width} мм, высота профиля {f.profile}% от ширины, посадочный диаметр {f.diameter} дюймов.</p></details>
          <details className="faq"><summary>Сколько стоит монтаж R{f.diameter}?</summary><p>{nC === items.length && nC > 0 ? "" : `Полный шиномонтаж четырёх колёс R${f.diameter} — ${rub(setFull(prices, "car", f.diameter!))}, для низкого профиля, RunFlat и внедорожников — ${rub(setFull(prices, "lp", f.diameter!))}. `}Все цены — на странице <Link href="/shinomontazh/ceny/">цен на шиномонтаж</Link>. Сумма «шины + монтаж» видна в корзине до заказа.</p></details>
          <details className="faq"><summary>Какого года будут шины?</summary><p>{FRESH_TEXT}</p></details>
        </section>
      )}

      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: title,
        itemListElement: shown.slice(0, 30).map((t, i) => ({ "@type": "ListItem", position: (pageN - 1) * PAGE_SIZE + i + 1, url: `${SITE.url}/shina/${t.slug}/` })),
      }} />
    </div>
  );
}
