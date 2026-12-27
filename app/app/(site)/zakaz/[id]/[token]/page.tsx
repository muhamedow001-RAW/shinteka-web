import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import CallButton from "@/components/CallButton";
import { catalog, rub, sizeFull } from "@/lib/catalog";
import { getPoints } from "@/lib/store";
import { contacts } from "@/lib/contacts";
import { pageTexts } from "@/lib/texts/render";
import { followLinks, currentStatus, orderByToken } from "@/lib/order-notify";
import { CUSTOMER_LABEL, STEPS_DELIVERY, STEPS_PICKUP, mskTime, statusText } from "@/lib/order-status";

// Страница заказа по личной ссылке, без регистрации (владелец 05.12). Не индексируется, не кэшируется.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ваш заказ", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string; token: string }> };

export default async function OrderPage({ params }: Props) {
  const { id, token } = await params;
  const o = await orderByToken(id, token);
  if (!o) notFound();
  const [status, points, { phone }, t] = await Promise.all([currentStatus(o), getPoints(), contacts(), pageTexts("zakaz")]);
  const point = points.find((p) => p.id === o.pointId);
  const delivery = Boolean(o.delivery);
  const steps = delivery ? STEPS_DELIVERY : STEPS_PICKUP;
  const hist = o.history ?? [{ s: "accepted" as const, at: o.createdAt }];
  const when = (s: string) => hist.filter((h) => h.s === s).at(-1)?.at;
  const curIdx = steps.indexOf(status);
  const follow = followLinks(o);
  const text = statusText(status, { pointName: point?.name ?? "точка", hours: point?.hours ?? "Ежедневно 9:00–20:00", delivery, phone });
  const tire = (tid: string) => catalog().find((x) => x.id === tid);

  return (
    <div className="wrap order-page">
      <section className="section-tight">
        <p className="eyebrow">Заказ {o.id} · от {mskTime(o.createdAt)}</p>
        <h1>{CUSTOMER_LABEL[status]}</h1>
        <p className="lead">{text}</p>
      </section>

      {status === "cancelled" ? null : (
        <ol className="order-steps" aria-label="Статус заказа">
          {steps.map((s, i) => {
            const at = when(s);
            const state = i < curIdx ? "done" : i === curIdx ? "now" : "next";
            return (
              <li key={s} className={`os-${state}`} aria-current={state === "now" ? "step" : undefined}>
                <b>{CUSTOMER_LABEL[s]}</b>
                <span className="small muted">{at && state !== "next" ? mskTime(at) : state === "next" ? "впереди" : ""}</span>
              </li>
            );
          })}
        </ol>
      )}

      {(follow.tg || follow.max) && status !== "done" && status !== "cancelled" && t.on("follow") && (
        <section className="section-tight order-follow">
          <h2>{t.r("follow.h2")}</h2>
          {t.p("follow.text", { className: "muted" })}
          <div className="row">
            {follow.tg && <a className="btn btn-secondary" href={follow.tg} target="_blank" rel="noopener noreferrer">Следить в Telegram</a>}
            {follow.max && <a className="btn btn-secondary" href={follow.max} target="_blank" rel="noopener noreferrer">Следить в Макс</a>}
          </div>
        </section>
      )}

      <section className="section-tight grid-2">
        <div>
          <h2>{t.r("order.h2")}</h2>
          <table className="t num">
            <tbody>
              {o.lines.map((l) => {
                const x = tire(l.tireId);
                return <tr key={l.tireId}><td>{x ? <Link href={`/shina/${x.slug}/`}>{l.name ?? `${x.brand} ${x.model} ${sizeFull(x)}`}</Link> : l.name ?? "Шина"}</td><td>{l.qty} шт × {rub(l.price)}</td></tr>;
              })}
              {o.withMounting && <tr><td>Шиномонтаж{o.bigCar ? " (кроссовер, внедорожник, минивэн)" : ""}</td><td>{rub(o.mountingPrice)}</td></tr>}
              {o.delivery && <tr><td>Доставка ({o.delivery.zoneName})</td><td>{rub(o.delivery.price)}</td></tr>}
              <tr><th>Итого</th><th>{rub(o.total)}</th></tr>
            </tbody>
          </table>
          {t.p("order.pay", { className: "small muted" })}
        </div>
        <div>
          <h2>{t.r(delivery ? "order.delivery" : "order.pickup")}</h2>
          {delivery ? <p>{o.delivery!.address}</p> : point && (
            <>
              <p><b>{point.name}</b><br />{point.address}<br /><span className="muted">{point.hours}</span></p>
              <p><a href={`https://yandex.ru/maps/?rtext=~${point.lat},${point.lng}`} target="_blank" rel="noopener noreferrer">{t.s("order.route")}</a></p>
            </>
          )}
          <div className="row" style={{ marginTop: 12 }}><CallButton /></div>
        </div>
      </section>
    </div>
  );
}
