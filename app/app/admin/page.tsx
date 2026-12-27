import Link from "@/components/Link";
import { requireAdmin } from "@/lib/auth";
import { getCallbacks, getLeads, getOrders, getPoints, getSections } from "@/lib/store";
import { ORDER_STATUS_LABEL, attention, lastNotice, revenue, rubShort } from "@/lib/admin-stats";
import { mskTime } from "@/lib/order-status";
import { notifyConfigured } from "@/lib/notify";
import { smsConfigured } from "@/lib/sms";
import { catalog } from "@/lib/catalog";
import { listArticles } from "@/lib/content";
import { catalogSource, getOutbox, getJournal, isStale, readCatalogFile, readStockAt } from "@/lib/sync";
import { staleArticlePrices } from "@/lib/stale-prices";
import { Icon, type IconName } from "./_shell/icons";
import QuickTiles from "./_shell/QuickTiles";

export const dynamic = "force-dynamic";

const ago = (iso?: string) => {
  if (!iso) return "—";
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (min < 1) return "только что";
  if (min < 60) return `${min} мин назад`;
  if (min < 48 * 60) return `${Math.round(min / 60)} ч назад`;
  return `${Math.round(min / 1440)} дн назад`;
};

function Kpi({ label, value, hint, href, icon, tone }: { label: string; value: string | number; hint?: string; href?: string; icon: IconName; tone?: "warn" }) {
  const body = (
    <>
      <span className="adm-kpi-ic" aria-hidden="true"><Icon name={icon} /></span>
      <span className="adm-kpi-label">{label}</span>
      <b className="adm-kpi-value">{value}</b>
      {hint && <span className="adm-kpi-hint">{hint}</span>}
    </>
  );
  return href ? <Link href={href} className={`adm-kpi${tone ? ` ${tone}` : ""}`}>{body}</Link> : <div className={`adm-kpi${tone ? ` ${tone}` : ""}`}>{body}</div>;
}

function Health({ ok, title, text }: { ok: boolean | null; title: string; text: string }) {
  return (
    <li className={`adm-health ${ok === null ? "off" : ok ? "ok" : "bad"}`}>
      <span className="adm-dot" aria-hidden="true" />
      <span><b>{title}</b><span className="small muted"> — {text}</span></span>
    </li>
  );
}

export default async function AdminHome() {
  await requireAdmin();
  const [orders, calls, leads, points, articles, sections] = await Promise.all([getOrders(), getCallbacks(), getLeads(), getPoints(), listArticles(), getSections()]);
  // серверная страница, строится на каждый запрос (force-dynamic) — текущее время здесь и нужно
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const week = revenue(orders, 7, now);
  const month = revenue(orders, 30, now);
  const drafts = articles.filter((a) => a.status === "draft").length;
  const stale = new Set((await staleArticlePrices()).map((h) => h.slug)).size;
  const todo = [...attention(orders, calls, leads, now, drafts), ...(stale ? [{ text: `Прайс изменился, а в статьях прежняя цена: ${stale}`, href: "/admin/ceny/#stati", urgent: false }] : [])];
  const newOrders = orders.filter((o) => o.status === "new").length;
  const newCalls = calls.filter((c) => c.status === "new").length;
  const newLeads = leads.filter((l) => l.status === "new").length;

  // Tires Sync: последний обмен, очередь, ошибки за сутки
  const ts = catalogSource() === "ts";
  const [file, outbox, journal, stockAt] = ts ? await Promise.all([readCatalogFile(), getOutbox(), getJournal(), readStockAt()]) : [null, [], [], undefined];
  const lastSync = (file ? file.deltaAt || file.fullAt : undefined) || undefined;
  const pending = outbox.filter((i) => i.status === "pending" || i.status === "sent").length;
  const failed = outbox.filter((i) => i.status === "failed").length;
  const errors = journal.filter((e) => e.kind === "error" && now - Date.parse(e.at) < 864e5);
  const syncOk = ts ? !!lastSync && now - Date.parse(lastSync) < 3600e3 && !failed : null;

  const tg = lastNotice(orders, "tg");
  const sms = lastNotice(orders, "sms");
  const max = lastNotice(orders, "max");
  const chText = (configured: boolean, last: { at: string; ok: boolean } | null) =>
    !configured ? "не подключено" : last ? `последнее ${ago(last.at)}${last.ok ? "" : ", не доставлено"}` : "подключено, отправок ещё не было";

  return (
    <>
      <h1>Сводка</h1>

      <QuickTiles siteVersion={sections.version} drafts={drafts} />

      <div className="adm-kpis">
        <Kpi icon="cart" label="Новые заказы" value={newOrders} hint={newOrders ? "ждут обработки" : "всё обработано"} href="/admin/zakazy/?status=new" tone={newOrders ? "warn" : undefined} />
        <Kpi icon="phone" label="Перезвонить" value={newCalls} hint={newCalls ? "заявок без ответа" : "заявок нет"} href="/admin/zvonki/?status=new" tone={newCalls ? "warn" : undefined} />
        <Kpi icon="handshake" label="Заявки партнёров" value={newLeads} hint="новые" href="/admin/partnery/?status=new" />
        <Kpi icon="tag" label="Заказы за 7 дней" value={rubShort(week.sum)} hint={`${week.count} шт. · за 30 дней ${rubShort(month.sum)}`} href="/admin/zakazy/" />
      </div>

      <div className="adm-grid2">
        <section className="panel">
          <h2 className="adm-h2">Требует внимания</h2>
          {todo.length ? (
            <ul className="adm-todo">
              {todo.slice(0, 12).map((t) => (
                <li key={t.href} className={t.urgent ? "urgent" : undefined}>
                  <Link href={t.href}>{t.text}</Link>
                  {t.urgent && <span className="pill off">больше 2 ч</span>}
                </li>
              ))}
              {todo.length > 12 && <li className="small muted">и ещё {todo.length - 12}</li>}
            </ul>
          ) : (
            <p className="muted">Всё обработано — новых заказов и заявок нет.</p>
          )}
        </section>

        <section className="panel">
          <h2 className="adm-h2">Состояние системы</h2>
          <ul className="adm-healths">
            {ts ? (
              <Health ok={syncOk} title="Tires Sync" text={`обмен ${ago(lastSync)} · в каталоге ${catalog().length} шин${pending ? ` · в очереди ${pending}` : ""}${failed ? ` · не отправлено ${failed}` : ""}${errors.length ? ` · ошибок за сутки ${errors.length}` : ""}`} />
            ) : (
              <Health ok={null} title="Tires Sync" text="не подключён — каталог на демо-данных" />
            )}
            {stockAt && <Health ok={!isStale(stockAt, now)} title="Остатки и цены" text={`в Tires Sync обновлялись ${ago(stockAt)}${isStale(stockAt, now) ? " — сайт показывает старое наличие" : ""}`} />}
            <Health ok={notifyConfigured() ? true : null} title="Уведомления вам в Telegram" text={notifyConfigured() ? "о заказах и заявках приходят" : "не подключено"} />
            <Health ok={tg ? tg.ok : notifyConfigured() ? true : null} title="Покупателям в Telegram" text={chText(!!(process.env.TELEGRAM_SHOP_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN), tg)} />
            <Health ok={max ? max.ok : process.env.MAX_BOT_TOKEN ? true : null} title="Покупателям в Макс" text={chText(!!process.env.MAX_BOT_TOKEN, max)} />
            <Health ok={sms ? sms.ok : smsConfigured() ? true : null} title="SMS покупателям" text={chText(smsConfigured(), sms)} />
            <Health ok={points.some((p) => p.active)} title="Точки" text={`активных ${points.filter((p) => p.active).length} из ${points.length}`} />
          </ul>
          {errors.length > 0 && <p className="small err-text" style={{ marginTop: 8 }}>Последняя ошибка обмена: {errors.at(-1)!.type} — {errors.at(-1)!.detail?.slice(0, 160)}</p>}
          <p className="small muted" style={{ marginTop: 8 }}>Серый — не подключено (ключи задаются на сервере), зелёный — работает, красный — есть сбой.</p>
        </section>
      </div>

      <section className="panel" style={{ marginTop: 16 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
          <h2 className="adm-h2">Последние заказы</h2>
          <Link href="/admin/zakazy/">Все заказы →</Link>
        </div>
        {orders.length ? (
          <div className="table-scroll">
            <table className="t num">
              <thead><tr><th>№</th><th>Когда</th><th>Клиент</th><th>Точка</th><th>Сумма</th><th>Статус</th></tr></thead>
              <tbody>
                {orders.slice(-8).reverse().map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/admin/zakazy/#order-${o.id}`}>{o.id}</Link></td>
                    <td>{mskTime(o.createdAt)}</td>
                    <td>{o.name}</td>
                    <td>{o.delivery ? "доставка" : points.find((p) => p.id === o.pointId)?.name}</td>
                    <td>{rubShort(o.total)}</td>
                    <td><span className={`pill st-${o.status}`}>{ORDER_STATUS_LABEL[o.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Заказов пока нет.</p>
        )}
      </section>
    </>
  );
}
