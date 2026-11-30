import Link from "next/link";
import type { Tire } from "@/lib/types";
import { SEASON_NAME, pointQty, rub, sizeLabel, totalQty } from "@/lib/catalog";
import { AddToCart } from "./cart";
import TireImage from "./TireImage";

export function SeasonBadge({ t }: { t: Pick<Tire, "season"> }) {
  const cls = t.season === "winter" ? "b-winter" : t.season === "summer" ? "b-summer" : "b-all";
  return <span className={`badge ${cls}`}>{SEASON_NAME[t.season].one}</span>;
}

export function StockBadge({ t }: { t: Tire }) {
  if (pointQty(t) >= 4) return <span className="badge b-ok">В наличии · сегодня</span>;
  const sup = t.stock.find((s) => s.pointId === "supplier");
  if (sup && totalQty(t) >= 4) {
    const d = new Date(sup.readyDate).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
    return <span className="badge b-wait">Привезём {d}</span>;
  }
  return <span className="badge b-all">Мало: {totalQty(t)} шт</span>;
}

export default function TireCard({ t }: { t: Tire }) {
  const max = totalQty(t);
  return (
    <article className="tc">
      <Link href={`/shina/${t.slug}/`} className="tc-link">
        <TireImage seed={t.id} season={t.season} />
        <span className="small muted">{t.brand}</span>
        <h3 className="tc-title">{t.model}</h3>
        <span className="tc-size num">{sizeLabel(t)} {t.loadIndex}{t.speedIndex}</span>
      </Link>
      <div className="row" style={{ gap: 6 }}>
        <SeasonBadge t={t} />
        {t.studded && <span className="badge b-all">Шипы</span>}
        {t.season === "winter" && !t.studded && <span className="badge b-all">Липучка</span>}
        <span className="badge b-dot" title="Год производства">DOT {t.dotYear}</span>
      </div>
      <div className="small muted">Сцепление {t.euGrip} · Шум {t.euNoise} дБ</div>
      <div>
        <div className="tc-price num">{rub(t.price)}</div>
        <div className="small muted num">за 4 шт: {rub(t.price * 4)}</div>
      </div>
      <StockBadge t={t} />
      <AddToCart tireId={t.id} max={max} />
    </article>
  );
}
