"use client";
import { ShMark } from "@/components/Logo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { useCart } from "@/components/cart";
import { createOrder, type FormState } from "@/app/actions";

interface T { id: string; slug: string; name: string; size: string; price: number; diameter: number; max: number; dot: number; /** цена монтажа за 1 колесо (с сервера, из прайса) */ mount: { replace: number; assemble: number }; /** доплата за большую машину на колесо */ bigCar: { replace: number; assemble: number }; /** низкий профиль/RunFlat — доплата уже в цене */ lp: boolean }
interface P { id: string; name: string; address: string; hours: string; lat: number; lng: number }
interface Z { id: string; name: string; price: number }

const rub = (n: number) => n.toLocaleString("ru-RU") + " ₽";

type Svc = "replace" | "assemble" | "none";

export default function CartView({ tires, points, zones }: { tires: T[]; points: P[]; zones: Z[] }) {
  const [how, setHow] = useState<"pickup" | "delivery">("pickup");
  const [zoneId, setZone] = useState(zones[0]?.id ?? "");
  const { items, set, clear, ready } = useCart();
  const [svc, setSvc] = useState<Svc>("replace");
  const withMount = svc !== "none";
  const [bigCar, setBigCar] = useState(false);
  const [pointId, setPoint] = useState(points[0]?.id ?? "");
  const [state, setState] = useState<FormState>({ ok: false, message: "" });
  const [pending, start] = useTransition();
  const router = useRouter();
  const reqId = useRef(""); // один ключ на оформление: повторное нажатие не создаст второй заказ
  const rows = items.map((i) => ({ ...i, t: tires.find((t) => t.id === i.tireId) })).filter((r) => r.t) as { tireId: string; qty: number; t: T }[];
  const goods = rows.reduce((a, r) => a + r.qty * r.t.price, 0);
  const wheels = rows.reduce((a, r) => a + r.qty, 0);
  const mountOf = (s: "replace" | "assemble") => rows.reduce((a, r) => a + r.qty * (r.t.mount[s] + (bigCar ? r.t.bigCar[s] : 0)), 0);
  const bigExtra = svc === "none" ? 0 : rows.reduce((a, r) => a + r.qty * r.t.bigCar[svc], 0);
  const mount = svc !== "none" && how === "pickup" ? mountOf(svc) : 0;
  const ship = how === "delivery" ? zones.find((z) => z.id === zoneId)?.price ?? 0 : 0;
  // цена изменилась после открытия корзины — на кнопке сумма с сервера, следующее нажатие её подтверждает
  const total = state.newTotal ?? goods + mount + ship;
  const err = state.errors ?? {};

  if (!ready) return <p className="muted">Загружаем корзину…</p>;
  if (state.ok) {
    const p = points.find((x) => x.id === pointId);
    return (
      <div className="done" role="status">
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
  if (!rows.length) return (
    <div className="panel row" style={{ gap: 24 }}>
      <span className="advice-ic" aria-hidden="true"><ShMark size={30} /></span>
      <div><h3>Корзина пуста</h3><p className="muted">Подберите шины по размеру — <Link href="/shiny/">в каталог</Link>.</p></div>
    </div>
  );

  return (
    <div className="cart">
      <div className="stack">
        {rows.map((r) => (
          <div key={r.tireId} className="card cart-row">
            <div><Link href={`/shina/${r.t.slug}/`}><b>{r.t.name}</b></Link><div className="small muted">{r.t.size} · {rub(r.t.price)} за шт</div></div>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn btn-quiet btn-sm" aria-label="Меньше" onClick={() => set(r.tireId, r.qty - 1)}>−</button>
              <span className="num" style={{ minWidth: 24, textAlign: "center" }}>{r.qty}</span>
              <button className="btn btn-quiet btn-sm" aria-label="Больше" disabled={r.qty >= r.t.max} onClick={() => set(r.tireId, r.qty + 1)}>+</button>
            </div>
            <b className="num">{rub(r.qty * r.t.price)}</b>
          </div>
        ))}
        <button className="btn btn-quiet btn-sm" style={{ alignSelf: "flex-start" }} onClick={clear}>Очистить корзину</button>
      </div>

      <form className="panel stack" onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          reqId.current ||= crypto.randomUUID?.() ?? "";
          const res = await createOrder({ ...(reqId.current ? { reqId: reqId.current } : {}), expectedTotal: total, lines: rows.map((r) => ({ tireId: r.tireId, qty: r.qty })), pointId, withMounting: withMount && how === "pickup", ...(svc !== "none" && how === "pickup" ? { mountingService: svc, bigCar } : {}), ...(how === "delivery" ? { delivery: { zoneId, address: String(fd.get("address") ?? "") } } : {}), name: String(fd.get("name") ?? ""), phone: String(fd.get("phone") ?? ""), comment: String(fd.get("comment") ?? "") || undefined, consent: fd.get("consent") === "on" });
          setState(res);
          if (res.newTotal !== undefined) router.refresh();
          if (res.ok) { clear(); reqId.current = ""; }
        });
      }}>
        <h3>Оформление</h3>
        <div className="mc-group" role="radiogroup" aria-label="Как получить">
          <button type="button" role="radio" aria-checked={how === "pickup"} className={`chip${how === "pickup" ? " on" : ""}`} onClick={() => setHow("pickup")}>Забрать на точке</button>
          <button type="button" role="radio" aria-checked={how === "delivery"} className={`chip${how === "delivery" ? " on" : ""}`} onClick={() => setHow("delivery")}>Доставка</button>
        </div>
        {how === "delivery" && <>
          <div className={`field${err.delivery ? " err" : ""}`}><label htmlFor="cz">Зона доставки</label>
            <select id="cz" value={zoneId} onChange={(e) => setZone(e.target.value)}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name} — {rub(z.price)}</option>)}</select>
            <span className="small muted"><Link href="/dostavka/">Карта зон</Link> — посмотрите, в какую попадает ваш адрес.</span>
          </div>
          <div className={`field${err.address ? " err" : ""}`}><label htmlFor="ca">Адрес доставки</label><input id="ca" className="ym-disable-keys" name="address" required maxLength={200} autoComplete="street-address" />{err.address && <span className="small err-text">{err.address}</span>}</div>
        </>}
        {how === "pickup" && <div className="field"><label htmlFor="cp">Где забрать и поставить</label>
          <select id="cp" value={pointId} onChange={(e) => setPoint(e.target.value)}>{points.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.address}</option>)}</select>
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
        <div className="total-line num">
          <span>Шины {rub(goods)}</span>{mount > 0 && <><span className="muted">+</span><span>монтаж {rub(mount)}</span></>}{ship > 0 && <><span className="muted">+</span><span>доставка {rub(ship)}</span></>}<span className="muted">=</span><b>{rub(goods + mount + ship)}</b>
        </div>
        <p className="small" style={{ color: "var(--c-success)" }}>Оплата при получении.</p>
        <div className={`field${err.name ? " err" : ""}`}><label htmlFor="cn">Имя</label><input id="cn" className="ym-disable-keys" name="name" autoComplete="name" required maxLength={60} />{err.name && <div className="msg">{err.name}</div>}</div>
        <div className={`field${err.phone ? " err" : ""}`}><label htmlFor="ct">Телефон</label><input id="ct" className="ym-disable-keys" name="phone" type="tel" autoComplete="tel" required maxLength={30} />{err.phone && <div className="msg">{err.phone}</div>}</div>
        <div className="field"><label htmlFor="cc">Комментарий</label><textarea id="cc" className="ym-disable-keys" name="comment" maxLength={500} /></div>
        <label className="row small" style={{ gap: 8 }}><input type="checkbox" name="consent" required /> <span>Согласен на <Link href="/soglasie/" target="_blank">обработку персональных данных</Link> по <Link href="/politika/" target="_blank">политике</Link></span></label>
        {state.message && !state.ok && <p role="alert" style={{ color: "var(--c-error)" }}>{state.message}</p>}
        <button className="btn btn-primary" disabled={pending}>{pending ? "Оформляем…" : `Оформить заказ · ${rub(total)}`}</button>
      </form>
    </div>
  );
}
