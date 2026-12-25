import type { Metadata } from "next";
import Link from "@/components/Link";
import { requireAdmin } from "@/lib/auth";
import { SECTIONS, STATUS_LABEL, articlePath, getSettings, listArticles, sectionOf, trialPassed, type ArticleStatus, type Section } from "@/lib/content";
import { countBy } from "@/lib/admin-stats";
import { approveQuick, autopublishAction } from "./actions";
import ListFilters from "../_shell/ListFilters";
import ActionButton from "../_shell/ActionButton";
import Flash from "../_shell/Flash";
import s from "./stati.module.css";

export const metadata: Metadata = { title: "Статьи — админка", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type SP = Promise<{ status?: string; msg?: string; q?: string; r?: string }>;

const isStatus = (v: unknown): v is ArticleStatus => typeof v === "string" && v in STATUS_LABEL;
const isSection = (v: unknown): v is Section => typeof v === "string" && v in SECTIONS;
const dt = (iso: string) => new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });
const norm = (x: string) => x.toLowerCase().replace(/ё/g, "е");

export default async function AdminArticlesPage({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = isStatus(sp.status) ? sp.status : undefined;
  const rubric = isSection(sp.r) ? sp.r : undefined;
  const q = (sp.q ?? "").slice(0, 80);
  const [all, settings] = await Promise.all([listArticles(), getSettings()]);
  const words = norm(q).split(/\s+/).filter(Boolean);
  const found = all
    .filter((a) => !rubric || sectionOf(a) === rubric)
    .filter((a) => words.every((w) => norm(`${a.h1} ${a.title} ${a.slug} ${a.keywords.join(" ")}`).includes(w)));
  const list = found.filter((a) => !status || a.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const passed = trialPassed(settings);
  const waiting = all.filter((a) => a.status === "draft").length;
  const rubricHref = (r?: Section) => {
    const p = new URLSearchParams();
    if (r) p.set("r", r);
    if (status) p.set("status", status);
    if (q) p.set("q", q);
    const qs = p.toString();
    return qs ? `/admin/stati/?${qs}` : "/admin/stati/";
  };

  return (
    <>
      <Flash msg={sp.msg} />
      <h1>Статьи: советы, вопросы, блог</h1>

      <section className={`panel ${s.settings}`} aria-label="Настройки SEO-агента">
        <div className="stack" style={{ gap: 4 }}>
          <b>Автопубликация агента: {settings.autopublish && passed ? "включена" : "выключена"}</b>
          <span className="small muted">
            Агент публикует сам только статьи, прошедшие все автопроверки. Остальные — в черновики.
            {waiting > 0 && <> Ждут одобрения: <b>{waiting}</b>.</>}
          </span>
          {!passed && <span className={s.trial}>Испытательный период: одобрено {settings.approvedCount} из {settings.trialRequired}</span>}
        </div>
        <form action={autopublishAction}>
          <input type="hidden" name="on" value={settings.autopublish ? "0" : "1"} />
          <button className="btn btn-secondary btn-sm" disabled={!passed && !settings.autopublish} type="submit">
            {settings.autopublish ? "Выключить автопубликацию" : "Включить автопубликацию"}
          </button>
        </form>
      </section>

      <nav className="adm-chips" aria-label="Рубрика" style={{ margin: "16px 0 8px" }}>
        <Link href={rubricHref()} className={`chip${!rubric ? " on" : ""}`} aria-current={!rubric ? "true" : undefined}>Все рубрики</Link>
        {(Object.keys(SECTIONS) as Section[]).map((r) => (
          <Link key={r} href={rubricHref(r)} className={`chip${rubric === r ? " on" : ""}`} aria-current={rubric === r ? "true" : undefined}>
            {SECTIONS[r].name} <span className="adm-chip-n">{all.filter((a) => sectionOf(a) === r).length}</span>
          </Link>
        ))}
      </nav>
      <ListFilters base="/admin/stati/" keep={{ r: rubric }} status={status} q={q} options={STATUS_LABEL} counts={countBy(found)} total={found.length} placeholder="Заголовок или ключевое слово" />

      {list.length === 0 ? (
        <p className="muted">{all.length ? "По этому фильтру статей нет." : "Статей пока нет."}</p>
      ) : (
        <div className="table-scroll">
          <table className="t">
            <thead><tr><th>Заголовок</th><th>Рубрика</th><th>Статус</th><th>Проверки</th><th>Создана</th></tr></thead>
            <tbody>
              {list.map((a) => {
                const failed = a.checks.filter((c) => !c.ok).length;
                const canQuick = a.status === "draft" && a.checks.length > 0 && !failed;
                return (
                  <tr key={a.slug} id={`article-${a.slug}`}>
                    <td>
                      <Link href={`/admin/stati/${a.slug}/`}>{a.h1}</Link>
                      <div className="caption">{articlePath(a)} · {a.author === "agent" ? "SEO-агент" : "человек"}</div>
                    </td>
                    <td className="small">{SECTIONS[sectionOf(a)].name}</td>
                    <td>
                      <div className="adm-qs">
                        <span className={`${s.status} ${s[a.status] ?? ""}`}>{STATUS_LABEL[a.status]}</span>
                        {canQuick && <ActionButton run={approveQuick.bind(null, a.slug)} label="Опубликовать" busy="Публикуем…" confirmText={`Опубликовать «${a.h1}» без открытия статьи? Все автопроверки пройдены.`} />}
                        {a.status === "published" && <a href={articlePath(a)} target="_blank" rel="noopener" className="small">на сайте ↗</a>}
                      </div>
                    </td>
                    <td>{a.checks.length === 0 ? <span className="muted">—</span> : failed ? <span className={s.fail}>не прошло {failed} из {a.checks.length}</span> : <span className={s.ok}>все {a.checks.length} ок</span>}</td>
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
