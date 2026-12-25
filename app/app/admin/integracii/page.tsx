import { requireAdmin } from "@/lib/auth";
import { getIntegrations, getOrders } from "@/lib/store";
import { catalog } from "@/lib/catalog";
import { catalogSource, getJournal, getOutbox, ordersLive, isStale, readCatalogFile, readStockAt } from "@/lib/sync";
import { notifyConfigured } from "@/lib/notify";
import { smsConfigured } from "@/lib/sms";
import { lastNotice } from "@/lib/admin-stats";
import { CHANNEL_NAME, readPosted, socialChannels, socialData, socialLinks, socialQueue, type Channel } from "@/lib/social";
import IntegrationsForm from "./IntegrationsForm";
import ActionButton from "../_shell/ActionButton";
import { retryOutbox, syncNow, testNotify } from "./actions";
import Versions from "../_shell/Versions";
import { stamp } from "../_shell/stamp";

export const dynamic = "force-dynamic";

const msk = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const KIND: Record<string, string> = { webhook: "Вебхук", sync: "Обмен", outbox: "Отправка", order: "Заказ", error: "Ошибка" };
const OUTBOX: Record<string, string> = { "order.create": "заказ", "order.cancel": "отмена заказа", "order.notices": "журнал уведомлений", "callback.create": "заявка на звонок", "lead.create": "заявка партнёра", "booking.create": "запись" };

export default async function AdminIntegrations() {
  await requireAdmin();
  const [cfg, orders] = await Promise.all([getIntegrations(), getOrders()]);
  const ts = catalogSource() === "ts";
  const [file, outbox, journal, stockAt] = ts ? await Promise.all([readCatalogFile(), getOutbox(), getJournal(), readStockAt()]) : [null, [], [], undefined];
  const failed = outbox.filter((i) => i.status === "failed");
  const pending = outbox.filter((i) => i.status === "pending" || i.status === "sent");
  const events = journal.slice(-25).reverse();
  // очередь постов в каналы: что уже вышло и что дальше (lib/social.ts)
  const channels = socialChannels();
  const social = await socialData();
  const posted = await readPosted().catch(() => null);
  const shown: Channel = channels[0] ?? "telegram";
  const queue = posted ? socialQueue(social, posted, shown, new Date(), 7) : [];
  const title = new Map(social.articles.map((a) => [a.slug, a.h1]));
  const ch = (on: boolean, last: { at: string; ok: boolean } | null) => (!on ? <span className="pill">не подключено</span> : last ? <span className={`pill ${last.ok ? "ok" : "off"}`}>последнее {msk(last.at)}{last.ok ? "" : " — не дошло"}</span> : <span className="pill ok">подключено</span>);

  return (
    <>
      <h1>Интеграции и синхронизация</h1>

      <section className="panel stack" id="tires-sync">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <h2 className="adm-h2" style={{ margin: 0 }}>Tires Sync</h2>
          {ts && (
            <div className="row" style={{ gap: 8 }}>
              <ActionButton run={syncNow.bind(null, false)} label="Обменяться сейчас" busy="Обмениваемся…" kind="primary" />
              <ActionButton run={syncNow.bind(null, true)} label="Загрузить каталог целиком" busy="Загружаем…" confirmText="Загрузить весь каталог из Tires Sync заново? Займёт до минуты." />
            </div>
          )}
        </div>
        {ts ? (
          <>
            <p className="small muted">Обмен идёт сам каждые 15 минут: изменения каталога, статусы заказов, отправка заказов и заявок; раз в сутки — каталог целиком. Кнопка — то же самое прямо сейчас.</p>
            <dl className="adm-dl">
              <dt>Последний обмен</dt><dd>{msk(file?.deltaAt || file?.fullAt)}</dd>
              {stockAt && <><dt>Остатки в Tires Sync обновлялись</dt><dd>{isStale(stockAt) ? <span className="err-text">{msk(stockAt)} — давно, сайт показывает старое наличие</span> : msk(stockAt)}</dd></>}
              <dt>Каталог целиком</dt><dd>{msk(file?.fullAt)}</dd>
              <dt>Шин на сайте</dt><dd>{catalog().length}</dd>
              <dt>Заказы в Tires Sync</dt><dd>{ordersLive() ? "уходят поставщику автоматически" : "с пометкой «тест» — поставщику не передаются, пока вы не решите иначе"}</dd>
              <dt>Ждут отправки</dt><dd>{pending.length || "нет"}</dd>
              <dt>Не отправлено</dt><dd>{failed.length ? <span className="err-text">{failed.length}</span> : "нет"}</dd>
            </dl>
            {failed.length > 0 && (
              <div className="adm-failed">
                <ul className="small">{failed.slice(0, 10).map((i) => <li key={i.id}>{OUTBOX[i.kind] ?? i.kind} {i.ref} — {i.lastError ?? "не дошло"} ({msk(i.updatedAt)})</li>)}</ul>
                <ActionButton run={retryOutbox} label="Повторить неотправленные" busy="Отправляем…" />
              </div>
            )}
            <details className="adm-journal">
              <summary><b>Журнал обмена</b> <span className="small muted">— последние {events.length} событий</span></summary>
              <div className="table-scroll">
                <table className="t">
                  <thead><tr><th>Когда</th><th>Что</th><th>Результат</th><th>Подробности</th></tr></thead>
                  <tbody>{events.map((e, i) => (
                    <tr key={`${e.at}-${i}`} className={e.kind === "error" ? "adm-row-err" : undefined}>
                      <td className="small">{msk(e.at)}</td>
                      <td className="small">{KIND[e.kind] ?? e.kind}: {e.type}{e.ref ? ` ${e.ref}` : ""}</td>
                      <td className="small">{e.result}</td>
                      <td className="small muted">{e.detail?.slice(0, 140)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </details>
          </>
        ) : (
          <p className="muted">Не подключён — каталог на демо-данных. Подключение: ключ из панели Tires Sync («Подключения → Сайт») в настройках сервера и CATALOG_SOURCE=ts.</p>
        )}
      </section>

      <section className="panel stack" style={{ marginTop: 16 }} id="kanaly">
        <h2 className="adm-h2" style={{ margin: 0 }}>Уведомления и боты</h2>
        <p className="small muted">Ключи ботов и SMS хранятся только на сервере (в настройках окружения), в админку их не вводим — так их не украсть через браузер. Здесь видно, что подключено и работает.</p>
        <table className="t">
          <tbody>
            <tr><td><b>Вам в Telegram</b><div className="small muted">о новых заказах и заявках, без имён и телефонов</div></td><td>{ch(notifyConfigured(), null)}</td><td>{notifyConfigured() && <ActionButton run={testNotify} label="Отправить пробное" busy="Отправляем…" />}</td></tr>
            <tr><td><b>Покупателям в Telegram</b><div className="small muted">бот подбора и статусы заказа</div></td><td>{ch(!!(process.env.TELEGRAM_SHOP_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN), lastNotice(orders, "tg"))}</td><td /></tr>
            <tr><td><b>Покупателям в Макс</b><div className="small muted">тот же бот в Макс</div></td><td>{ch(!!process.env.MAX_BOT_TOKEN, lastNotice(orders, "max"))}</td><td /></tr>
            <tr><td><b>SMS покупателям</b><div className="small muted">SMS.ru: «Принят», «Готов к выдаче», «Передан в доставку», «Отменён»</div></td><td>{ch(smsConfigured(), lastNotice(orders, "sms"))}</td><td className="small muted">пробное SMS платное — проверим на запуске</td></tr>
          </tbody>
        </table>
      </section>

      <section className="panel stack" style={{ marginTop: 16 }} id="posty">
        <h2 className="adm-h2" style={{ margin: 0 }}>Посты в канал</h2>
        <p className="small muted">Один пост в день, с 10:00 до 20:00: через один — полезный материал и цены с наличием (размер целиком, прайс). Посты с ценами собираются перед отправкой из каталога и прайса, без «лучших цен» и призывов: так это сведения об ассортименте, а не реклама, которая в Telegram с 1 января 2027 года запрещена.</p>
        <dl className="adm-dl">
          <dt>Каналы</dt><dd>{channels.length ? channels.map((c) => (c === "telegram" ? `Telegram ${process.env.TELEGRAM_CHANNEL}` : CHANNEL_NAME[c])).join(", ") : <span className="pill">не подключён</span>}</dd>
          <dt>Ссылки на сайт</dt><dd>{socialLinks() ? "есть" : "пока без ссылок — включим, когда сайт откроется в интернете"}</dd>
          <dt>Вышло</dt><dd>{posted ? posted.length : <span className="err-text">журнал постов повреждён — публикация остановлена</span>}</dd>
        </dl>
        {/* eslint-disable-next-line @next/next/no-img-element -- картинка рисуется на лету, next/image её не уменьшает */}
        {queue.length > 0 && <><b className="small">Следующие</b><ol className="small adm-posts" style={{ paddingLeft: 20 }}>{queue.map((a) => <li key={a.id}><details><summary>{a.title}</summary><div className="row" style={{ gap: 8, marginTop: 8 }}>{(a.arts ?? []).map((_, n) => <img key={n} src={`/admin/integracii/kartinka/?id=${encodeURIComponent(a.id)}&n=${n}`} alt={`Кадр ${n + 1} к посту «${a.title}»`} width={280} height={350} loading="lazy" style={{ border: "1px solid var(--line, #ddd)", borderRadius: 8, maxWidth: "100%", height: "auto" }} />)}</div><p style={{ whiteSpace: "pre-line", margin: "8px 0" }}>{a.text}</p></details></li>)}</ol></>}
        {posted && posted.length > 0 && <details><summary><b>Уже вышли</b></summary><ul className="small">{posted.slice(-20).reverse().map((p) => <li key={`${p.channel}-${p.slug}`}>{msk(p.at)}, {CHANNEL_NAME[p.channel]} — {title.get(p.slug) ?? p.slug.replace("size:", "наличие ").replace("price:", "прайс ")}</li>)}</ul></details>}
      </section>

      <h2 className="adm-h2" style={{ marginTop: 24 }}>Счётчики, поисковики, телефония</h2>
      <p className="muted" style={{ marginBottom: 16 }}>Вставьте только номер или код из кабинета сервиса — код счётчиков сайт соберёт сам. Пустое поле — интеграция выключена.</p>
      <IntegrationsForm key={stamp(cfg)} cfg={cfg} />
      <Versions file="integrations.json" title="Версии настроек интеграций" />
    </>
  );
}
