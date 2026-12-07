import Link from "next/link";

/** Фильтр списка: чипы статусов со счётчиками и поиск (GET — адрес можно сохранить в закладки) */
export default function ListFilters({ base, status, q, options, counts, total, placeholder = "Номер, имя или телефон" }: { base: string; status?: string; q?: string; options: Record<string, string>; counts: Record<string, number>; total: number; placeholder?: string }) {
  const href = (s?: string) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s);
    if (q) p.set("q", q);
    const qs = p.toString();
    return qs ? `${base}?${qs}` : base;
  };
  return (
    <div className="adm-filters">
      <nav className="adm-chips" aria-label="Фильтр по статусу">
        <Link href={href()} className={`chip${!status ? " on" : ""}`} aria-current={!status ? "true" : undefined}>Все <span className="adm-chip-n">{total}</span></Link>
        {Object.entries(options).map(([k, label]) => (
          <Link key={k} href={href(k)} className={`chip${status === k ? " on" : ""}`} aria-current={status === k ? "true" : undefined}>
            {label} <span className="adm-chip-n">{counts[k] ?? 0}</span>
          </Link>
        ))}
      </nav>
      <form className="adm-find" action={base} role="search">
        {status && <input type="hidden" name="status" value={status} />}
        <input type="search" name="q" defaultValue={q} placeholder={placeholder} aria-label="Поиск по списку" />
        <button className="btn btn-sm btn-secondary">Найти</button>
        {q && <Link href={href(status)} className="small">Сбросить</Link>}
      </form>
    </div>
  );
}
