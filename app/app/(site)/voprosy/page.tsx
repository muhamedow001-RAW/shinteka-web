import type { Metadata } from "next";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { CATEGORIES, articlePath, listPublished, type Category } from "@/lib/content";
import { SITE } from "@/lib/site";

export const revalidate = 60;

export const metadata: Metadata = {
  title: fitTitle("Вопросы и ответы о шинах, дисках и шиномонтаже"),
  description: fitDesc("Короткие ответы на частые вопросы: когда переобуваться, глубина протектора, год выпуска шины, балансировка, параметры дисков. С источниками — законы, ГОСТ, данные производителей."),
  alternates: { canonical: "/voprosy/" }, openGraph: og("/voprosy/"),
};

export default async function Voprosy() {
  const list = await listPublished("voprosy");
  const groups = (Object.keys(CATEGORIES) as Category[]).map((c) => ({ c, items: list.filter((a) => (a.category ?? "shiny") === c) })).filter((g) => g.items.length);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Вопросы и ответы" }]} />
      <section className="section-tight">
        <h1>Вопросы и ответы</h1>
        <p className="lead">Короткий ответ — сразу, подробности и источники — внутри.</p>
        {groups.length > 1 && <nav className="row" style={{ marginTop: 12 }} aria-label="Темы">{groups.map((g) => <a key={g.c} className="chip" href={`#${g.c}`}>{CATEGORIES[g.c]} · {g.items.length}</a>)}</nav>}
      </section>
      {list.length === 0 && <p className="muted">Ответы скоро появятся.</p>}
      {groups.map((g) => (
        <section key={g.c} id={g.c} className="section-tight">
          <h2>{CATEGORIES[g.c]}</h2>
          <div className="qa-list">
            {g.items.map((a) => (
              <Link key={a.slug} href={articlePath(a)} className="qa-item">
                <b>{a.h1}</b>
                {a.answer && <span className="small muted">{a.answer}</span>}
              </Link>
            ))}
          </div>
        </section>
      ))}
      <p className="small muted section-tight">Ответы проверены по законам, ГОСТ и данным производителей — <Link href="/redakciya/">как мы проверяем факты</Link>. Также читайте <Link href="/sovety/">советы</Link> и <Link href="/blog/">блог</Link>.</p>
      {list.some((a) => a.answer) && (
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: list.filter((a) => a.answer).map((a) => ({ "@type": "Question", name: a.h1, acceptedAnswer: { "@type": "Answer", text: a.answer, url: `${SITE.url}${articlePath(a)}` } })),
        }} />
      )}
    </div>
  );
}
