import { cache } from "react";
import Link from "@/components/Link";
import type { Tire } from "@/lib/types";
import { SEASON_NAME, pointQty, rub, sizeFull, totalQty } from "@/lib/catalog";
import { mountForWheel, tireKind } from "@/lib/prices";
import { SUPPLIER_DAYS, stockWords } from "@/lib/stock";
import { getPrices } from "@/lib/store";
import { AddToCart } from "./cart";
import TireImage from "./TireImage";

// прайс читаем один раз на страницу, а не на каждую карточку
const pricesOnce = cache(getPrices);

export function SeasonBadge({ t }: { t: Pick<Tire, "season"> }) {
  const cls = t.season === "winter" ? "b-winter" : t.season === "summer" ? "b-summer" : "b-all";
  return <span className={`badge ${cls}`}>{SEASON_NAME[t.season].one}</span>;
}

export function StockBadge({ t }: { t: Tire }) {
  if (pointQty(t) > 0) return <span className="badge b-ok">Есть на точке · сегодня</span>;
  return <span className="badge b-wait">К выдаче через {SUPPLIER_DAYS}</span>;
}

/** Сколько осталось: меньше комплекта — числом (столько же пишет кнопка), остальное словами */
export function leftText(t: Tire): string | null {
  const n = totalQty(t);
  const sup = t.stock.find((s) => s.pointId === "supplier");
  return n > 0 && n < 4 ? `осталось ${n} шт` : sup ? stockWords(sup.qty) : null;
}

/** Наличие одной строкой: «Сегодня на точках: Юнона 4 шт» или «Со склада, 1–2 дня · мало»; names — id точки → название (только активные) */
function Avail({ t, names = {} }: { t: Tire; names?: Record<string, string> }) {
  const rows = t.stock.filter((s) => s.pointId !== "supplier" && s.qty > 0 && names[s.pointId]);
  if (rows.length) return <span className="tc-av ok tc-points">Сегодня на точках: {rows.map((s, i) => <span key={s.pointId}>{i > 0 && " · "}{names[s.pointId]} <b className="num">{s.qty} шт</b></span>)}</span>;
  if (pointQty(t) > 0) return <span className="tc-av ok">Есть на точке, сегодня</span>;
  const left = leftText(t);
  return <span className="tc-av">Со склада, {SUPPLIER_DAYS}{left && <span className="muted"> · {left}</span>}</span>;
}

/** Телефон — строка (фото слева), планшет и ПК — плитка; разметка одна, вид — в components.css */
export default async function TireCard({ t, names }: { t: Tire; names?: Record<string, string> }) {
  const max = totalQty(t);
  const n = Math.min(4, max); // цена — за столько, сколько реально можно купить (как на кнопке)
  const mount = mountForWheel(await pricesOnce(), "replace", tireKind(t), t.diameter, t.lightTruck);
  const kind = [t.season === "winter" ? (t.studded ? "шипы" : "липучка") : SEASON_NAME[t.season].many.toLowerCase(), t.lightTruck && "лёгкогрузовая", t.runflat && "RunFlat"].filter(Boolean).join(" · ");
  return (
    <article className="tc">
      <Link href={`/shina/${t.slug}/`} className="tc-link">
        <TireImage seed={t.id} season={t.season} src={t.image} alt={`${t.brand} ${t.model}`} />
        <span className="tc-info">
          <span className="tc-brand">{t.brand}</span>
          <h2 className="tc-title">{t.model}</h2>
          <span className="tc-size num">{sizeFull(t)} {t.loadIndex}{t.speedIndex} <span className="muted">· {kind}</span></span>
          {t.euGrip && t.euNoise ? <span className="tc-av muted">Сцепление {t.euGrip} · Шум {t.euNoise} дБ</span> : null}
          <Avail t={t} names={names} />
        </span>
      </Link>
      <div className="tc-buy">
        <div className="tc-sum num">
          <div><span className="tc-price">{rub(t.price)}</span> <span className="small muted">за шт</span></div>
          {n === 4 ? <div className="tc-set">4 шт с монтажом <b>{rub(4 * (t.price + mount))}</b></div> : n > 1 && <div className="tc-set">{n} шт <b>{rub(t.price * n)}</b></div>}
        </div>
        <AddToCart tireId={t.id} max={max} compact />
      </div>
    </article>
  );
}
