import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { STATUS_LABEL, getArticle, articlePath } from "@/lib/content";
import Blocks from "@/app/(site)/sovety/Blocks";
import { approveAction, rejectAction, unpublishAction } from "../actions";
import s from "../stati.module.css";
import Flash from "../../_shell/Flash";

export const metadata: Metadata = { title: "Статья — админка", robots: { index: false, follow: false } };

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ msg?: string }> };

export default function AdminArticlePage(props: Props) {
  return (
    <div className={s.page}>
      <Link href="/admin/stati/" className="small">← Все статьи</Link>
      <Suspense fallback={<p className="muted">Загружаем…</p>}>
        <ArticleCard {...props} />
      </Suspense>
    </div>
  );
}

async function ArticleCard({ params, searchParams }: Props) {
  await connection();
  await requireAdmin();
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const a = await getArticle(slug);
  if (!a) notFound();
  const failed = a.checks.filter((c) => !c.ok);
  const isPublished = a.status === "published";

  return (
    <>
      <Flash msg={sp.msg} error={!!sp.msg && !/^(Опубликовано|Отклонено|Снято)/.test(sp.msg)} />
      <div className="stack">
        <div className="row">
          <span className={`${s.status} ${s[a.status] ?? ""}`}>{STATUS_LABEL[a.status]}</span>
          <span className="small muted">{a.author === "agent" ? "SEO-агент" : "Человек"} · {articlePath(a)}</span>
          {isPublished && <a className="small" href={articlePath(a)} target="_blank" rel="noopener">Открыть на сайте ↗</a>}
        </div>
        <h1>{a.h1}</h1>
        {a.reviewNote && <p className="small muted">Комментарий: {a.reviewNote}</p>}
      </div>

      <section className="panel stack" aria-label="Действия">
        {failed.length > 0 && <p className="notice">Статья не прошла {failed.length} проверк(и). Одобрить можно, но сначала прочитайте замечания ниже.</p>}
        <div className={s.actions}>
          {!isPublished && (
            <form action={approveAction}>
              <input type="hidden" name="slug" value={a.slug} />
              <button className="btn btn-primary" type="submit">Одобрить и опубликовать</button>
            </form>
          )}
          {isPublished && (
            <form action={unpublishAction}>
              <input type="hidden" name="slug" value={a.slug} />
              <button className="btn btn-quiet" type="submit">Снять с публикации</button>
            </form>
          )}
          {a.status !== "rejected" && (
            <form action={rejectAction} className={s.reject}>
              <input type="hidden" name="slug" value={a.slug} />
              <div className="field">
                <label htmlFor="note">Причина отклонения</label>
                <textarea id="note" name="note" required minLength={3} maxLength={1000} placeholder="Что не так: факты, тон, ссылки…" />
              </div>
              <button className="btn btn-quiet" type="submit">Отклонить (с комментарием)</button>
            </form>
          )}
        </div>
      </section>

      <section className="stack" aria-label="Проверки">
        <h2>Автопроверки</h2>
        {a.checks.length === 0 ? (
          <p className="muted">Проверок нет — статья написана человеком. Прогнать аудит: <code>cd seo-agent &amp;&amp; npm run audit</code>.</p>
        ) : (
          <div className={s.wide}>
            <table className="t">
              <thead><tr><th>Проверка</th><th>Итог</th><th>Комментарий</th></tr></thead>
              <tbody>
                {a.checks.map((c) => (
                  <tr key={c.name}><td>{c.name}</td><td className={c.ok ? s.ok : s.fail}>{c.ok ? "ок" : "нет"}</td><td>{c.note}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="stack" aria-label="SEO">
        <h2>SEO</h2>
        <dl className={s.seo}>
          <dt>Title ({a.title.length})</dt><dd>{a.title}</dd>
          <dt>Description ({a.description.length})</dt><dd>{a.description}</dd>
          <dt>Ключи</dt><dd>{a.keywords.join(", ")}</dd>
          <dt>Ссылки</dt><dd>{a.relatedLinks.map((l) => <div key={l.href}><Link href={l.href}>{l.label}</Link> <span className="caption">{l.href}</span></div>)}</dd>
        </dl>
      </section>

      <section className="stack" aria-label="Предпросмотр">
        <h2>Предпросмотр</h2>
        <div className={`${s.preview} prose`}>
          <Blocks blocks={a.blocks} />
        </div>
      </section>
    </>
  );
}
