import Link from "@/components/Link";
import type { Tire } from "@/lib/types";
import { SEASON_NAME, pointQty, rub, sizeFull, totalQty } from "@/lib/catalog";
import { SUPPLIER_DAYS, stockWords } from "@/lib/stock";
import { AddToCart } from "./cart";
import TireImage from "./TireImage";

export function SeasonBadge({ t }: { t: Pick<Tire, "season"> }) {
  const cls = t.season === "winter" ? "b-winter" : t.season === "summer" ? "b-summer" : "b-all";
  return <span className={`badge ${cls}`}>{SEASON_NAME[t.season].one}</span>;
}

export function StockBadge({ t }: { t: Tire }) {
  if (pointQty(t) > 0) return <span className="badge b-ok">Есть на точке · сегодня</span>;
  return <span className="badge b-wait">К выдаче через {SUPPLIER_DAYS}</span>;
}

/** Общий остаток со склада — словами (точное число не показываем) */
export function SupplierStock({ t }: { t: Tire }) {
  const sup = t.stock.find((s) => s.pointId === "supplier");
  const w = sup ? stockWords(sup.qty) : null;
  return w ? <div className="small muted">На складе: <b>{w}</b></div> : null;
}

/** Остаток по своим точкам: «Юнона 4 · Руставели >20»; names — id точки → название (только активные) */
export function PointStock({ t, names }: { t: Tire; names: Record<string, string> }) {
  const rows = t.stock.filter((s) => s.pointId !== "supplier" && s.qty > 0 && names[s.pointId]);
  if (!rows.length) return null;
  return <div className="small tc-points">Сегодня на точках: {rows.map((s, i) => <span key={s.pointId}>{i > 0 && " · "}{names[s.pointId]} <b className="num">{s.qty} шт</b></span>)}</div>;
}

export default function TireCard({ t, names }: { t: Tire; names?: Record<string, string> }) {
  const max = totalQty(t);
  const set = Math.min(4, max); // цена комплекта — за столько, сколько реально можно купить (как на кнопке)
  return (
    <article className="tc">
      <Link href={`/shina/${t.slug}/`} className="tc-link">
        <TireImage seed={t.id} season={t.season} src={t.image} alt={`${t.brand} ${t.model}`} />
        <span className="small muted">{t.brand}</span>
        <h2 className="tc-title">{t.model}</h2>
        <span className="tc-size num">{sizeFull(t)} {t.loadIndex}{t.speedIndex}</span>
      </Link>
      <div className="row" style={{ gap: 6 }}>
        <SeasonBadge t={t} />
        {t.studded && <span className="badge b-all">Шипы</span>}
        {t.season === "winter" && !t.studded && <span className="badge b-all">Липучка</span>}
        {t.lightTruck && <span className="badge b-all">Лёгкогрузовая</span>}
      </div>
      {t.euGrip && t.euNoise ? <div className="small muted">Сцепление {t.euGrip} · Шум {t.euNoise} дБ</div> : null}
      <div>
        <div className="tc-price num">{rub(t.price)}</div>
        {set > 1 && <div className="small muted num">за {set} шт: {rub(t.price * set)}</div>}
      </div>
      <StockBadge t={t} />
      {names && <PointStock t={t} names={names} />}
      <SupplierStock t={t} />
      <AddToCart tireId={t.id} max={max} compact />
    </article>
  );
}
