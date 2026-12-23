import Link from "next/link";
import { AVG_TIRE, B2B_PAGES, PICKUP_TIERS, SELL_TIERS, cabinetUrl, pctText, perSet, range, rub } from "@/lib/b2b";
import { SITE } from "@/lib/site";
import "./partner.css";

/** Полоса раздела B2B: подстраницы + вход в кабинет партнёра (панель Tires Sync) */
export function B2BBar({ current }: { current?: string }) {
  const cab = cabinetUrl();
  return (
    <nav className="b2b-bar" aria-label="Раздел для партнёров">
      <div className="wrap b2b-bar-in">
        <Link href="/partneram/" className={`b2b-home${current === "/partneram/" ? " on" : ""}`}>Шинтека для бизнеса</Link>
        <ul>
          {B2B_PAGES.map((p) => (
            <li key={p.href}><Link href={p.href} className={current === p.href ? "on" : undefined} aria-current={current === p.href ? "page" : undefined}>{p.short}</Link></li>
          ))}
        </ul>
        {cab && (
          <a href={cab} className="btn btn-secondary b2b-cab" rel="nofollow noopener">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2h7v12H6M2 8h8M7 5l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
            Личный кабинет
          </a>
        )}
      </div>
    </nav>
  );
}

/** Таблица «уровень → ₽ с комплекта» (крупно рубли, проценты мелко) */
export function MoneyTable({ kind }: { kind: "sell" | "pickup" }) {
  const tiers = kind === "sell" ? SELL_TIERS : PICKUP_TIERS;
  return (
    <div className="b2b-money">
      <table className="t">
        <caption className="small muted">
          {kind === "sell" ? "Ваша выгода с комплекта из 4 шин" : "Ваш доход за выданный комплект из 4 шин"}
        </caption>
        <thead><tr><th>{kind === "sell" ? "Шин в месяц" : "Выдано шин в месяц"}</th><th>С комплекта</th></tr></thead>
        <tbody>
          {tiers.map((t) => (
            <tr key={t.from}>
              <td>{range(t)}</td>
              <td><b>≈ {rub(perSet(t.pct))}</b> <span className="b2b-pct">{kind === "sell" ? `на ${pctText(t.pct)} ниже розницы` : `${pctText(t.pct)} цены`}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted">Расчёт от средней цены шины в наших заказах — около {rub(AVG_TIRE)} (осень 2026). Точная сумма зависит от цены шин в заказе.</p>
    </div>
  );
}

/** Призыв в конце подстраниц */
export function B2BCta({ text }: { text: string }) {
  return (
    <section className="section-tight b2b-cta">
      <div>
        <h2>Стать партнёром Шинтеки</h2>
        <p className="muted">{text}</p>
      </div>
      <Link href="/partneram/#zayavka" className="btn btn-primary">Оставить заявку</Link>
    </section>
  );
}

/** Ссылки на соседние страницы раздела */
export function B2BSiblings({ current }: { current: string }) {
  return (
    <section className="section-tight">
      <h2>Ещё форматы</h2>
      <ul className="b2b-sib">
        {B2B_PAGES.filter((p) => p.href !== current).map((p) => <li key={p.href}><Link href={p.href}>{p.title}</Link></li>)}
        <li><Link href="/partneram/">Все условия для партнёров</Link></li>
      </ul>
    </section>
  );
}

/** Разметка услуги для B2B-страниц: только подтверждённые факты (город, для кого) */
export function serviceLd(name: string, path: string, description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    description,
    url: new URL(path, SITE.url).toString(),
    serviceType: "Поставка шин для шиномонтажей и продавцов шин",
    provider: { "@type": "Organization", name: "Шинтека", url: SITE.url },
    areaServed: [{ "@type": "City", name: "Санкт-Петербург" }, { "@type": "AdministrativeArea", name: "Ленинградская область" }],
    audience: { "@type": "BusinessAudience", audienceType: "Шиномонтажи, автосервисы, продавцы шин" },
  };
}
