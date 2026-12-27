import Link from "@/components/Link";
import { requireAdmin } from "@/lib/auth";
import { SECTIONS, articlePath, listPublished, sectionOf } from "@/lib/content";
import { PAGES } from "@/lib/texts/registry";
import { editedPages } from "@/lib/texts/store";
import type { PageDef } from "@/lib/texts/types";

/** Что правится в своих разделах, а не здесь */
const ELSEWHERE = [
  { href: "/admin/ceny/", name: "Цены на шиномонтаж и ремонт" },
  { href: "/admin/dostavka/", name: "Зоны и цены доставки" },
  { href: "/admin/tochki/", name: "Адреса, часы и телефоны точек" },
  { href: "/admin/brendy/", name: "Описания брендов шин" },
  { href: "/admin/glavnaya/", name: "Версия сайта, плитки разделов и сезон" },
  { href: "/admin/rekvizity/", name: "Реквизиты" },
];
const day = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

function Item({ id, name, path, at }: { id: string; name: string; path: string; at?: string }) {
  return (
    <li>
      <Link href={`/admin/teksty/${id}/`}><b>{name}</b><span className="small muted">{path}</span></Link>
      {at !== undefined && <span className="badge b-wait">изменена{at && ` ${day(at)}`}</span>}
    </li>
  );
}

export default async function TextsList({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const raw = (await searchParams).q;
  const q = typeof raw === "string" ? raw.trim().slice(0, 100) : "";
  const [edited, articles] = await Promise.all([editedPages(), listPublished()]);
  const has = (s: string) => s.toLowerCase().includes(q.toLowerCase());
  const pages = (Object.values(PAGES) as PageDef[]).filter((p) => !q || has(p.name) || has(p.path) || has(p.group));
  const groups = [...new Set(pages.map((p) => p.group))];
  const found = articles.filter((a) => !q || has(a.h1) || has(a.title));
  return (
    <>
      <h1>Страницы и тексты</h1>
      <p className="muted" style={{ margin: "4px 0 16px", maxWidth: 720 }}>Откройте страницу, измените текст и нажмите «Сохранить» — на сайте он появится сразу. Любую правку можно вернуть.</p>
      <form className="adm-find" role="search" style={{ marginBottom: 20 }}>
        <input type="search" name="q" defaultValue={q} placeholder="Название страницы или статьи" aria-label="Найти страницу" />
        <button className="btn btn-sm btn-secondary">Найти</button>
        {q && <Link href="/admin/teksty/" className="small">Сбросить</Link>}
      </form>
      {q && !pages.length && !found.length && <p className="panel">Ничего не нашлось. Попробуйте другое слово.</p>}
      <div className="tx-groups">
        {groups.map((g) => (
          <section key={g} className="panel">
            <h2 className="adm-h2">{g}</h2>
            <ul className="tx-list">{pages.filter((p) => p.group === g).map((p) => <Item key={p.id} id={p.id} name={p.name} path={p.path} at={edited[p.id]} />)}</ul>
          </section>
        ))}
        {!q && (
          <section className="panel">
            <h2 className="adm-h2">Правится в своих разделах</h2>
            <ul className="tx-list">{ELSEWHERE.map((x) => <li key={x.href}><Link href={x.href}><b>{x.name}</b></Link></li>)}</ul>
          </section>
        )}
      </div>
      {found.length > 0 && <h2 className="adm-h2" style={{ marginTop: 28 }}>Статьи</h2>}
      {Object.entries(SECTIONS).map(([k, s]) => {
        const list = found.filter((a) => sectionOf(a) === k);
        return list.length > 0 && (
          <details key={k} className="panel tx-articles" open={Boolean(q)}>
            <summary><b>{s.name}</b> <span className="small muted">{list.length}</span></summary>
            <ul className="tx-list">{list.map((a) => <Item key={a.slug} id={`stati/${a.slug}`} name={a.h1} path={articlePath(a)} at={edited[`stati/${a.slug}`]} />)}</ul>
          </details>
        );
      })}
    </>
  );
}
