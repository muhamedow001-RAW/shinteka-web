"use client";
import Link from "@/components/Link";
import SizePicker from "@/components/SizePicker";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useCart } from "@/components/cart";
import { cartTires, createOrder, type FormState } from "@/app/actions";
import type { CartTire } from "@/lib/cart-tires";

type T = CartTire;
interface P { id: string; name: string; address: string; hours: string; lat: number; lng: number }
interface Z { id: string; name: string; price: number }

/** «Санкт-Петербург, ул. Руставели, 5 к9» → «ул. Руставели, 5 к9»: в списке на телефоне полный адрес обрезается */
const shortAddress = (a: string) => a.replace(/^(Санкт-Петербург|Ленинградская обл\.), /, "");
const rub = (n: number) => n.toLocaleString("ru-RU") + " ₽";

const REQ_KEY = "shinteka-order-req";
/**
 * Ключ оформления: один и тот же состав заказа — один ключ, даже если связь оборвалась или страницу обновили,
 * — повторное нажатие не создаст второй заказ. Изменили состав — ключ новый.
 */
function requestId(sig: string): string | undefined {
  try {
    const old = JSON.parse(sessionStorage.getItem(REQ_KEY) ?? "null") as { sig: string; id: string } | null;
    if (old?.sig === sig) return old.id;
    const id = crypto.randomUUID();
    sessionStorage.setItem(REQ_KEY, JSON.stringify({ sig, id }));
    return id;
  } catch {
    return undefined; // приватный режим или старый браузер — оформляем без ключа
  }
}

/** Поля с ошибкой по порядку на экране: на первое переводим фокус */
const FIELD_ID: [string, string][] = [["address", "ca"], ["name", "cn"], ["phone", "ct"]];

type Svc = "replace" | "assemble" | "none";

export default function CartView({ points, zones }: { points: P[]; zones: Z[] }) {
  const [how, setHow] = useState<"pickup" | "delivery">("pickup");
  const [zoneId, setZone] = useState(zones[0]?.id ?? "");
  const { items, set, clear, ready } = useCart();
  const [svc, setSvc] = useState<Svc>("replace");
  const withMount = svc !== "none";
  const [bigCar, setBigCar] = useState(false);
  const [pointId, setPoint] = useState(points[0]?.id ?? "");
  const [state, setState] = useState<FormState>({ ok: false, message: "" });
  const [pending, start] = useTransition();
  // шины корзины с сервера: null — такой в продаже больше нет, нет ключа — ещё не спрашивали
  const [known, setKnown] = useState<Record<string, T | null>>({});
  const [loadErr, setLoadErr] = useState(false);
  const fails = useRef(0);
  const load = useCallback(async (ids: string[]) => {
    try {
      const list = await cartTires(ids);
      setKnown((k) => ({ ...k, ...Object.fromEntries(ids.map((id) => [id, list.find((t) => t.id === id) ?? null])) }));
      setLoadErr(false);
      return list;
    } catch {
      setLoadErr(true);
      return null;
    }
  }, []);
  const doneRef = useRef<HTMLDivElement>(null);
  const [confirmed, setConfirmed] = useState({ sig: "", total: 0 });
  const missing = items.filter((i) => known[i.tireId] === undefined).map((i) => i.tireId).join(",");
  useEffect(() => {
    if (!ready || !missing) return;
    const timer = setTimeout(() => void load(missing.split(",")));
    return () => clearTimeout(timer);
  }, [ready, missing, load]);
  // пока шина лежала в корзине, остаток мог уменьшиться — предлагаем столько, сколько есть
  const rows = items.flatMap((i) => { const t = known[i.tireId]; return t ? [{ tireId: i.tireId, qty: Math.min(i.qty, t.max), cut: i.qty > t.max, t }] : []; });
  const gone = items.filter((i) => known[i.tireId] === null);
  const goods = rows.reduce((a, r) => a + r.qty * r.t.price, 0);
  const wheels = rows.reduce((a, r) => a + r.qty, 0);
  const mountOf = (s: "replace" | "assemble") => rows.reduce((a, r) => a + r.qty * (r.t.mount[s] + (bigCar ? r.t.bigCar[s] : 0)), 0);
  const bigExtra = svc === "none" ? 0 : rows.reduce((a, r) => a + r.qty * r.t.bigCar[svc], 0);
  const mount = svc !== "none" && how === "pickup" ? mountOf(svc) : 0;
  const ship = how === "delivery" ? zones.find((z) => z.id === zoneId)?.price ?? 0 : 0;
  // цена изменилась после открытия корзины — на кнопке сумма с сервера, следующее нажатие её подтверждает
  const sig = JSON.stringify([rows.map((r) => [r.tireId, r.qty]), how, how === "pickup" ? [pointId, svc, bigCar] : zoneId]);
  const total = confirmed.sig === sig ? confirmed.total : goods + mount + ship;
  const err = state.errors ?? {};

  // после заказа на телефоне экран оставался на подвале — показываем «Спасибо»; при ошибке — первое поле с ошибкой
  useEffect(() => {
    if (state.ok) {
      doneRef.current?.scrollIntoView({ block: "start" });
      doneRef.current?.focus({ preventScroll: true });
    } else {
      const id = FIELD_ID.find(([k]) => state.errors?.[k])?.[1];
      if (id) document.getElementById(id)?.focus();
    }
  }, [state]);

  // ссылка из бота: /korzina/?zakaz=<шина>.<сколько>.<точка>.<монтаж 0|1> — корзина уже собрана, остаётся имя и телефон
  const fromBot = useRef(false);
  useEffect(() => {
    if (!ready || fromBot.current) return;
    fromBot.current = true;
    const m = /^([\w-]{1,20})\.(\d{1,2})\.([\w-]{1,30})\.([01])$/.exec(new URLSearchParams(window.location.search).get("zakaz") ?? "");
    if (!m) return;
    window.history.replaceState(null, "", window.location.pathname); // обновление страницы не вернёт удалённое
    void cartTires([m[1]]).then((list) => { const t = list[0]; if (t && +m[2] > 0) set(t.id, Math.min(+m[2], t.max)); }).catch(() => {});
    setTimeout(() => { if (points.some((p) => p.id === m[3])) setPoint(m[3]); setSvc(m[4] === "1" ? "replace" : "none"); });
  }, [ready, points, set]);

  const goneNote = gone.length > 0 && (
    <div className="panel row" role="status">
      <p>{gone.length === 1 ? "Одной шины из корзины" : `Шин из корзины: ${gone.length} —`} больше нет в продаже. <Link href="/shiny/">Подобрать замену</Link></p>
      <button type="button" className="btn btn-quiet btn-sm" onClick={() => gone.forEach((g) => set(g.tireId, 0))}>Убрать</button>
    </div>
  );

  if (!ready) return <p className="muted">Загружаем корзину…</p>;
  if (state.ok) {
    const p = points.find((x) => x.id === pointId);
    return (
      <div className="done" role="status" ref={doneRef} tabIndex={-1}>
        <div className="ok-box"><b>Спасибо!</b> {state.message}</div>
        <h2>Что дальше</h2>
        <ol className="next-steps">
          <li><b>Готовим заказ 1–2 дня</b><span>{how === "pickup" ? "и бесплатно привозим шины на выбранную точку" : "и передаём в доставку"}</span></li>
          <li><b>Сообщим, когда готов</b><span>уведомление или звонок менеджера — гадать и ждать не нужно</span></li>
          {how === "pickup" && p ? (
            <li><b>Заберите: {p.name}</b><span>{p.address} · {p.hours.toLowerCase()} · <a href={`https://yandex.ru/maps/?rtext=~${p.lat},${p.lng}`} target="_blank" rel="noopener">маршрут</a> · оплата при получении</span></li>
          ) : (
            <li><b>Доставка</b><span>время согласуем по телефону · оплата при получении</span></li>
          )}
        </ol>
        {state.url && (
          <div className="order-follow">
            <p><b>Статус заказа</b> — на <a href={state.url}>странице заказа</a>. Сохраните ссылку: регистрация не нужна.</p>
            {(state.follow?.tg || state.follow?.max) && (
              <div className="row">
                {state.follow.tg && <a className="btn btn-secondary" href={state.follow.tg} target="_blank" rel="noopener noreferrer">Следить в Telegram</a>}
                {state.follow.max && <a className="btn btn-secondary" href={state.follow.max} target="_blank" rel="noopener noreferrer">Следить в Макс</a>}
              </div>
            )}
          </div>
        )}
        <div className="row">
          {state.url && <a href={state.url} className="btn btn-primary">Открыть страницу заказа</a>}
          <Link href="/shiny/" className="btn btn-quiet">Вернуться в каталог</Link>
        </div>
      </div>
    );
  }
  if (missing) return loadErr
    ? <div className="panel stack" role="alert"><p>Не получилось загрузить корзину. Шины в ней сохранены.</p><button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Обновить страницу</button></div>
    : <p className="muted" role="status">Загружаем корзину…</p>;
  if (!rows.length) return gone.length ? goneNote : (
    <div className="panel stack">
      <h2>Корзина пуста</h2>
      <p className="muted">Выберите размер — покажем шины в наличии с ценой за комплект и монтажом. Размер написан на боковине, например 205/55 R16.</p>
      <SizePicker />
      <p><Link href="/shiny/">Все шины в наличии</Link></p>
    </div>
  );

  return (
      <form className="cart" onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const reqId = requestId(sig);
          let res: FormState;
          try {
            res = await createOrder({ ...(reqId ? { reqId } : {}), expectedTotal: total, lines: rows.map((r) => ({ tireId: r.tireId, qty: r.qty })), pointId, withMounting: withMount && how === "pickup", ...(svc !== "none" && how === "pickup" ? { mountingService: svc, bigCar } : {}), ...(how === "delivery" ? { delivery: { zoneId, address: String(fd.get("address") ?? "") } } : {}), name: String(fd.get("name") ?? ""), phone: String(fd.get("phone") ?? ""), comment: String(fd.get("comment") ?? "") || undefined, consent: fd.get("consent") === "on" });
          } catch {
            // второй сбой подряд — возможно, сайт обновился, пока корзина была открыта: старая страница заказ уже не отправит
            fails.current += 1;
            res = { ok: false, message: fails.current > 1 ? "Связи с сайтом всё ещё нет. Обновите страницу: корзина сохранится, второй заказ не создастся." : "Нет связи с сайтом. Всё, что вы ввели, на месте — нажмите кнопку ещё раз. Второй заказ не создастся." };
          }
          setState(res);
          if (res.newTotal !== undefined) { setConfirmed({ sig, total: res.newTotal }); void load(rows.map((r) => r.tireId)); }
          if (res.ok) { clear(); try { sessionStorage.removeItem(REQ_KEY); } catch {} }
        });
      }}>
      <div className="stack">
        {goneNote}
        {rows.map((r) => (
          <div key={r.tireId} className="card cart-row">
            <div><Link href={`/shina/${r.t.slug}/`}><b>{r.t.name}</b></Link><div className="small muted">{r.t.size} · {rub(r.t.price)} за шт</div>{r.cut && <div className="small" role="status">Доступно {r.t.max} шт</div>}</div>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-quiet btn-sm" aria-label="Меньше" onClick={() => set(r.tireId, r.qty - 1)}>−</button>
              <span className="num" style={{ minWidth: 24, textAlign: "center" }}>{r.qty}</span>
              <button type="button" className="btn btn-quiet btn-sm" aria-label="Больше" disabled={r.qty >= r.t.max} onClick={() => set(r.tireId, r.qty + 1)}>+</button>
            </div>
            <b className="num">{rub(r.qty * r.t.price)}</b>
          </div>
        ))}
        <button type="button" className="btn btn-quiet btn-sm" style={{ alignSelf: "flex-start" }} onClick={clear}>Очистить корзину</button>
        <div className="panel stack">
        <h2 className="h3">Получение и монтаж</h2>
        <div className="mc-group" role="radiogroup" aria-label="Как получить">
          <button type="button" role="radio" aria-checked={how === "pickup"} className={`chip${how === "pickup" ? " on" : ""}`} onClick={() => setHow("pickup")}>Забрать на точке</button>
          <button type="button" role="radio" aria-checked={how === "delivery"} className={`chip${how === "delivery" ? " on" : ""}`} onClick={() => setHow("delivery")}>Доставка</button>
        </div>
        {how === "delivery" && <>
          <div className={`field${err.delivery ? " err" : ""}`}><label htmlFor="cz">Зона доставки</label>
            <select id="cz" value={zoneId} onChange={(e) => setZone(e.target.value)}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name} — {rub(z.price)}</option>)}</select>
            <span className="small muted"><Link href="/dostavka/" target="_blank">Карта зон</Link> — посмотрите, в какую попадает ваш адрес.</span>
          </div>
          <div className={`field${err.address ? " err" : ""}`}><label htmlFor="ca">Адрес доставки</label><input id="ca" aria-invalid={Boolean(err.address)} aria-describedby="ca-e" className="ym-disable-keys" name="address" required maxLength={200} autoComplete="street-address" />{err.address && <span id="ca-e" className="small err-text">{err.address}</span>}</div>
        </>}
        {how === "pickup" && <div className="field"><label htmlFor="cp">Где забрать и поставить</label>
          <select id="cp" value={pointId} onChange={(e) => setPoint(e.target.value)}>{points.map((p) => <option key={p.id} value={p.id}>{p.name} — {shortAddress(p.address)}</option>)}</select>
          {points.filter((p) => p.id === pointId).map((p) => <span key={p.id} className="small muted">{p.address} · {p.hours.toLowerCase()}</span>)}
        </div>}
        {how === "pickup" && <fieldset className="mount-opts">
          <legend>Шиномонтаж · {wheels} {wheels === 1 ? "колесо" : wheels < 5 ? "колеса" : "колёс"}</legend>
          {([
            ["replace", "Полный шиномонтаж", "снимем колёса, поставим новые шины, отбалансируем", mountOf("replace")],
            ["assemble", "Сборка колёс", "шины на ваши диски с балансировкой, колёса заберёте готовыми", mountOf("assemble")],
            ["none", "Без шиномонтажа", "только шины", undefined],
          ] as const).map(([v, name, note, price]) => (
            <label key={v} className="mount-opt">
              <input type="radio" name="svc" value={v} checked={svc === v} onChange={() => setSvc(v)} />
              <span><b>{name}</b>{price !== undefined && <span className="num"> · {rub(price ?? 0)}</span>}<span className="small muted"> — {note}</span></span>
            </label>
          ))}
          {bigExtra > 0 && (
            <label className="mount-opt mount-extra">
              <input type="checkbox" checked={bigCar} onChange={(e) => setBigCar(e.target.checked)} />
              <span>Кроссовер, внедорожник или минивэн<span className="num"> · +{rub(bigExtra)}</span></span>
            </label>
          )}
          {withMount && rows.some((r) => r.t.lp) && <p className="small muted mount-extra">Доплата за низкий профиль и RunFlat уже в цене.</p>}
        </fieldset>}
        </div>
        <div className="panel stack">
        <h2 className="h3">Контакты</h2>
        <div className="cart-2">
        <div className={`field${err.name ? " err" : ""}`}><label htmlFor="cn">Имя</label><input id="cn" aria-invalid={Boolean(err.name)} aria-describedby="cn-e" className="ym-disable-keys" name="name" autoComplete="name" required maxLength={60} />{err.name && <div id="cn-e" className="msg">{err.name}</div>}</div>
        <div className={`field${err.phone ? " err" : ""}`}><label htmlFor="ct">Телефон</label><input id="ct" aria-invalid={Boolean(err.phone)} aria-describedby="ct-e" className="ym-disable-keys" name="phone" type="tel" autoComplete="tel" required maxLength={30} />{err.phone && <div id="ct-e" className="msg">{err.phone}</div>}</div>
        </div>
        <div className="field"><label htmlFor="cc">Комментарий</label><textarea id="cc" className="ym-disable-keys" name="comment" maxLength={500} /></div>
        </div>
      </div>
      <div className="panel stack cart-sum">
        <h2 className="h3">Ваш заказ</h2>
        <div className="total-line num">
          <div><span>Шины, {wheels} шт</span><span>{rub(goods)}</span></div>
          {mount > 0 && <div><span>Монтаж</span><span>{rub(mount)}</span></div>}
          {ship > 0 && <div><span>Доставка</span><span>{rub(ship)}</span></div>}
          <div><span>Итого</span><b>{rub(goods + mount + ship)}</b></div>
        </div>
        <p className="small" style={{ color: "var(--c-success)" }}>Оплата при получении.</p>
        <label className="row small" style={{ gap: 8, flexWrap: "nowrap", alignItems: "flex-start" }}><input type="checkbox" name="consent" required /> <span>Согласен на <Link href="/soglasie/" target="_blank">обработку персональных данных</Link> по <Link href="/politika/" target="_blank">политике</Link></span></label>
        {state.message && !state.ok && <p role="alert" style={{ color: "var(--c-error)" }}>{state.message}</p>}
        <button className="btn btn-primary" disabled={pending}>{pending ? "Оформляем…" : `Оформить заказ · ${rub(total)}`}</button>
      </div>
      </form>
  );
}
