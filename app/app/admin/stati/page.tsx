import type { Metadata } from "next";
import { articlePath } from "@/lib/content";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { STATUS_LABEL, getSettings, listArticles, trialPassed, type ArticleStatus } from "@/lib/content";
import { autopublishAction } from "./actions";
import s from "./stati.module.css";

export const metadata: Metadata = { title: "Статьи — админка", robots: { index: false, follow: false } };

type SP = Promise<{ status?: string; msg?: string }>;

const STATUSES = Object.keys(STATUS_LABEL) as ArticleStatus[];
const dt = (iso: string) => new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });

export default function AdminArticlesPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="wrap">
      <div className={s.page}>
        <h1>Статьи: советы, вопросы, блог</h1>
        <Suspense fallback={<p className="muted">Загружаем…</p>}>
          <ArticlesList searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function ArticlesList({ searchParams }: { searchParams: SP }) {
  await connection(); // всегда свежие данные, без кэша
  await requireAdmin();
  const sp = await searchParams;
  const filter = STATUSES.includes(sp.status as ArticleStatus) ? (sp.status as ArticleStatus) : undefined;
  const [all, settings] = await Promise.all([listArticles(), getSettings()]);
  const list = all.filter((a) => !filter || a.status === filter).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const count = (st: ArticleStatus) => all.filter((a) => a.status === st).length;
  const passed = trialPassed(settings);

  return (
    <>
      {sp.msg && <p className={s.msg} role="status">{sp.msg.slice(0, 200)}</p>}

      <section className={`panel ${s.settings}`} aria-label="Настройки SEO-агента">
        <div className="stack" style={{ gap: 4 }}>
          <b>Автопубликация агента: {settings.autopublish && passed ? "включена" : "выключена"}</b>
          <span className="small muted">Агент публикует сам только статьи, прошедшие все автопроверки. Остальные — в черновики.</span>
          {!passed && <span className={s.trial}>Испытательный период: одобрено {settings.approvedCount} из {settings.trialRequired}</span>}
        </div>
        <form action={autopublishAction}>
          <input type="hidden" name="on" value={settings.autopublish ? "0" : "1"} />
          <button className="btn btn-secondary btn-sm" disabled={!passed && !settings.autopublish} type="submit">
            {settings.autopublish ? "Выключить автопубликацию" : "Включить автопубликацию"}
          </button>
        </form>
      </section>

      <nav className={s.filters} aria-label="Фильтр по статусу">
        <Link className={`chip${!filter ? " on" : ""}`} href="/admin/stati/">Все ({all.length})</Link>
        {STATUSES.map((st) => (
          <Link key={st} className={`chip${filter === st ? " on" : ""}`} href={`/admin/stati/?status=${st}`}>{STATUS_LABEL[st]} ({count(st)})</Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <p className="muted">Статей с таким статусом нет.</p>
      ) : (
        <div className={s.wide}>
          <table className="t">
            <thead><tr><th>Заголовок</th><th>Статус</th><th>Проверки</th><th>Автор</th><th>Создана</th></tr></thead>
            <tbody>
              {list.map((a) => {
                const failed = a.checks.filter((c) => !c.ok).length;
                return (
                  <tr key={a.slug}>
                    <td><Link href={`/admin/stati/${a.slug}/`}>{a.h1}</Link><div className="caption">{articlePath(a)}</div></td>
                    <td><span className={`${s.status} ${s[a.status] ?? ""}`}>{STATUS_LABEL[a.status]}</span></td>
                    <td>{a.checks.length === 0 ? <span className="muted">—</span> : failed ? <span className={s.fail}>не прошло {failed} из {a.checks.length}</span> : <span className={s.ok}>все {a.checks.length} ок</span>}</td>
                    <td>{a.author === "agent" ? "SEO-агент" : "Человек"}</td>
                    <td className="num">{dt(a.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
