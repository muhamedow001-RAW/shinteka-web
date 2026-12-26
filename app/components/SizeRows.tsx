import Link from "@/components/Link";

export interface SizeRow { key: string; id?: string; href: string; label: string; extra?: string; note: string; price: string; sum: string }

/** Размеры или модели строками: нажимается вся строка (не меньше 56 px), цена всегда видна */
export default function SizeRows({ rows, label }: { rows: SizeRow[]; label: string }) {
  return (
    <ul className="rows" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key} id={r.id}>
          <Link href={r.href}>
            <span className="rows-l"><b className="num">{r.label}</b>{r.extra && <span className="muted"> {r.extra}</span>}</span>
            <b className="rows-p num">{r.price}</b>
            <span className="rows-n">{r.note}</span>
            <span className="rows-s num">{r.sum}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
