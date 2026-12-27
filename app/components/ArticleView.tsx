import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import ArticleImage from "@/components/ArticleImage";
import TireCard from "@/components/TireCard";
import Blocks, { faqItems } from "@/app/(site)/sovety/Blocks";
import s from "@/app/(site)/sovety/sovety.module.css";
import { applyFilter, canonicalPath, catalog, filterPath, pointQty, rub } from "@/lib/catalog";
import { SCHEMES, illustration, schemeFor, shareImage } from "@/lib/illustration";
import { CATEGORIES, SECTIONS, articlePath, moreArticles, sectionOf, type Article } from "@/lib/content";
import { listPublished } from "@/lib/texts/articles";
import { getActivePoints } from "@/lib/store";
import { SITE } from "@/lib/site";

const dateRu = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" });

/**
 * Страница материала для всех рубрик. Под быстрые ответы Алисы и Google:
 * вопрос — в H1, короткий прямой ответ — первым абзацем (и в разметке Answer / speakable),
 * дальше подробности, источники, дата проверки, переход к покупке.
 */
export default async function ArticleView({ a }: { a: Article }) {
  const sec = sectionOf(a);
  const meta = SECTIONS[sec];
  const url = `${SITE.url}${articlePath(a)}`;
  const faq = faqItems(a.blocks);
  const pic = illustration(a, catalog()), share = shareImage(pic);
  // схема поясняет текст: ставим её в конец первого раздела
  const scheme = pic.kind === "stock" ? schemeFor(a) : null, h2 = a.blocks.flatMap((b, i) => (b.type === "h2" ? [i] : [])), cut = scheme ? h2[1] ?? a.blocks.length : 0;
  const [points, more] = await Promise.all([getActivePoints(), listPublished().then((l) => moreArticles(a, l))]);
  const names = Object.fromEntries(points.map((p) => [p.id, p.name]));
  // подборка шин: по фильтру статьи, в наличии, дешёвые сверху
  const { label: shopLabel, ...shopFilter } = a.shop ?? { label: "" };
  const shop = a.shop ? applyFilter(shopFilter).filter((t) => pointQty(t) > 0).sort((x, y) => x.price - y.price).slice(0, 4) : [];
  // короткий переход к делу сразу после ответа: не все дочитывают до подборки внизу
  const fit = a.shop ? applyFilter(shopFilter) : [];
  const cta =
    /prokol|probilo|spuskaet|spushchen|vulkaniz/.test(a.slug) ? { href: "/shinomontazh/remont-shin/", text: "Ремонт шин и проколов: цены и адреса" }
    : a.category === "shinomontazh" ? { href: "/shinomontazh/ceny/", text: "Цены на шиномонтаж по вашему размеру" }
    : a.category === "diski" ? { href: "/shinomontazh/remont-diskov/", text: "Ремонт дисков: цены и адреса" }
    : a.shop ? { href: canonicalPath(shopFilter), text: fit.length ? `${shopLabel || "Шины в наличии"}: ${fit.length}, от ${rub(Math.min(...fit.map((t) => t.price)))}` : shopLabel || "Каталог шин" }
    : null;
  const updated = a.updatedAt ?? a.publishedAt ?? a.createdAt;
  const org = { "@type": "Organization", name: SITE.name, url: SITE.url };

  return (
    <div className="wrap">
      <Crumbs items={[{ name: meta.name, href: meta.path }, ...(a.category ? [{ name: CATEGORIES[a.category], href: `${meta.path}#${a.category}` }] : []), { name: a.h1 }]} />
      <article className={s.article}>
        <h1>{a.h1}</h1>
        <p className={s.meta}>
          {meta.one}{a.category ? ` · ${CATEGORIES[a.category]}` : ""} · {a.publishedAt ? dateRu(a.publishedAt) : ""}
          {a.updatedAt && a.updatedAt !== a.publishedAt ? ` · обновлено ${dateRu(a.updatedAt)}` : ""}
        </p>
        {a.answer && (
          <div className="qa-answer" role="note" aria-label="Короткий ответ">
            <b>Коротко</b>
            <p>{a.answer}</p>
          </div>
        )}
        {cta && <p className="qa-cta"><Link href={cta.href}>{cta.text} →</Link></p>}
        <figure className="art-fig">
            {pic.kind === "video" ? <video src={pic.src} controls playsInline preload="metadata" aria-label={pic.alt} /> : <ArticleImage src={pic.src} alt={pic.alt} sizes="(max-width: 760px) 100vw, 720px" eager />}
        </figure>
        {scheme && <><Blocks blocks={a.blocks.slice(0, cut)} /><figure className="art-fig"><ArticleImage src={`/img/stati/${scheme}.webp`} alt={SCHEMES[scheme]} sizes="(max-width: 760px) 100vw, 720px" /></figure></>}
        <Blocks blocks={a.blocks.slice(cut)} />

        {shop.length > 0 && (
          <section className="qa-shop" aria-label="Подобрать шины">
            <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
              <h2>{shopLabel || "Подобрать шины"}</h2>
              <Link href={filterPath(shopFilter)}>Все варианты →</Link>
            </div>
            <div className="grid-4">{shop.map((t) => <TireCard key={t.id} t={t} names={names} />)}</div>
          </section>
        )}

        {a.sources && a.sources.length > 0 && (
          <section className="qa-sources" aria-label="Источники">
            <h2>Источники</h2>
            <ol>
              {a.sources.map((x) => <li key={x.title}>{x.url ? <a href={x.url} rel="noopener nofollow" target="_blank">{x.title}</a> : x.title}</li>)}
            </ol>
          </section>
        )}
        <p className="qa-checked small muted">Факты проверены по источникам{updated ? ` ${dateRu(updated)}` : ""}. <Link href="/redakciya/">Как мы готовим и проверяем материалы</Link>.</p>

        {a.relatedLinks.length > 0 && (
          <nav className={s.related} aria-label="Читайте также">
            <h2>Подобрать шины и монтаж</h2>
            <ul>{a.relatedLinks.map((l) => <li key={l.href}><Link href={l.href}>{l.label} →</Link></li>)}</ul>
          </nav>
        )}
        {more.length > 0 && (
          <nav className={s.related} aria-label="Ещё по теме">
            <h2>Ещё по теме</h2>
            <ul>{more.map((x) => <li key={x.slug}><Link href={articlePath(x)}>{x.h1}</Link></li>)}</ul>
          </nav>
        )}
      </article>

      {/* не QAPage: Google разрешает её только страницам, где отвечают сами пользователи; ответ редакции — статья + FAQPage ниже */}
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": sec === "blog" ? "BlogPosting" : "Article",
        headline: a.h1,
        description: a.description,
        inLanguage: "ru",
        mainEntityOfPage: url,
        url,
        datePublished: a.publishedAt ?? a.createdAt,
        dateModified: updated,
        image: `${SITE.url}${share ? new URL(share, SITE.url).pathname : "/opengraph-image.png"}`,
        author: org,
        publisher: { ...org, logo: { "@type": "ImageObject", url: `${SITE.url}/brand/logo-512.png` } },
        ...(a.answer ? { abstract: a.answer, speakable: { "@type": "SpeakableSpecification", cssSelector: [".qa-answer p"] } } : {}),
        ...(a.sources?.length ? { citation: a.sources.map((x) => (x.url ? { "@type": "CreativeWork", name: x.title, url: x.url } : x.title)) } : {}),
      }} />
      {faq.length > 0 && (
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }} />
      )}
    </div>
  );
}
