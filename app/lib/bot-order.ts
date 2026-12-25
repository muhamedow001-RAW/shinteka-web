/**
 * Заказ в боте кнопками: шина → сколько → точка → с монтажом или без → итог. Весь выбор едет в самой кнопке
 * (callback_data, до 64 байт), поэтому бот ничего о покупателе не хранит.
 * Имя и телефон бот не спрашивает: переписка лежит на серверах Telegram за рубежом, а персональные данные россиян
 * с 01.07.2025 нельзя собирать через зарубежные базы (152-ФЗ, ст. 18 ч. 5). Контакты покупатель оставляет на нашем сайте,
 * корзина там уже заполнена; пока сайт не открыт — звонит.
 */
import { catalog, pointQty, rub, sizeFull, totalQty } from "./catalog";
import { bigCarExtra, mountForWheel, tireKind } from "./prices";
import type { BotData, BotReply } from "./bot";
import type { Tire } from "./types";

export const orderCb = (tireId: string) => `q:${tireId}`;
const RE = /^([qpms]):([\w-]{1,20})(?::(\d{1,2}))?(?::([\w-]{1,30}))?(?::([01]))?$/;
/** В фиде модель иногда уже с брендом: «Ikon Tyres» + «Ikon Character Ice 5» — бренд дважды не пишем */
export const fullModel = (t: Pick<Tire, "brand" | "model">) => (t.model.toLowerCase().startsWith(t.brand.split(" ")[0].toLowerCase()) ? t.model : `${t.brand} ${t.model}`);
export const tireName = (t: Tire) => `${fullModel(t)} ${sizeFull(t)} ${t.loadIndex}${t.speedIndex}`;

/** Ссылка на корзину с готовым составом: разбирает CartView */
export const cartPath = (id: string, qty: number, pointId: string, mount: boolean) => `/korzina/?zakaz=${id}.${qty}.${pointId}.${mount ? 1 : 0}`;

export function orderStep(data: string, d: BotData): { reply: BotReply; summary?: string } {
  const m = RE.exec(data);
  const t = m && catalog().find((x) => x.id === m[2]);
  const max = t ? Math.min(totalQty(t), 20) : 0;
  const gone = { reply: { text: "Этих шин уже нет в наличии. Напишите размер, например 205/55 R16, — покажу, что есть сейчас.", buttons: [] } };
  if (!m || !t || max < 1) return gone;
  const [, step, id, q, pointId, mnt] = m, qty = Number(q);
  if (step === "q") {
    const here = pointQty(t);
    return { reply: {
      text: `${tireName(t)}${t.studded ? ", шипы" : ""}\n${rub(t.price)} за шину\n${here > 0 ? `На точках: ${here} шт` : "Со склада привозим на точку за 1–2 дня"}\n\nСколько шин нужно?`,
      buttons: [...new Set([4, 2, 1].map((n) => Math.min(n, max)))].map((n) => ({ text: `${n} шт — ${rub(t.price * n)}`, cb: `p:${id}:${n}` })),
    } };
  }
  if (!(qty >= 1)) return gone;
  if (qty > max) return { reply: { text: `Осталось только ${max} шт.`, buttons: [{ text: "Выбрать количество заново", cb: orderCb(id) }] } };
  const points = d.points.filter((p): p is typeof p & { id: string } => !!p.id && /^[\w-]{1,30}$/.test(p.id));
  if (step === "p") return { reply: { text: `${tireName(t)}, ${qty} шт. Где заберёте?`, buttons: points.map((p) => ({ text: `${p.name}: ${p.address.replace(/^(Санкт-Петербург|Ленинградская обл\.), /, "")}`, cb: `m:${id}:${qty}:${p.id}` })) } };
  const point = points.find((p) => p.id === pointId);
  if (!point) return { reply: { text: "Выберите точку ещё раз.", buttons: [{ text: "Выбрать точку", cb: `p:${id}:${qty}` }] } };
  const work = qty * mountForWheel(d.prices, "replace", tireKind(t), t.diameter, t.lightTruck);
  if (step === "m") return { reply: { text: `Поставить шины сразу? Работа за ${qty} шт: снять и поставить колесо, заменить шину, балансировка.`, buttons: [{ text: `С шиномонтажом, +${rub(work)}`, cb: `s:${id}:${qty}:${pointId}:1` }, { text: "Только шины", cb: `s:${id}:${qty}:${pointId}:0` }] } };
  if (mnt === undefined) return gone;
  const mount = mnt === "1", total = t.price * qty + (mount ? work : 0), extra = mount ? qty * bigCarExtra(d.prices, "replace", t) : 0;
  const lines = [
    `${tireName(t)}, ${qty} шт: ${rub(t.price * qty)}`,
    mount ? `Шиномонтаж: ${rub(work)}` : "",
    `Итого: ${rub(total)}`,
    extra > 0 ? `Для кроссовера, внедорожника и минивэна монтаж дороже на ${rub(extra)}.` : "",
  ].filter(Boolean).join("\n");
  const end = d.sitePublic === false
    ? `Чтобы оформить, позвоните: ${d.phone}, ежедневно с 9:00 до 20:00. Назовите шину и точку — менеджер подтвердит наличие.`
    : "Осталось указать имя и телефон на сайте, корзина уже заполнена. Менеджер подтвердит наличие.";
  return {
    reply: {
      text: `Ваш заказ\n${lines}\n\nТочка: ${point.name}, ${point.address}. ${point.hours}. Оплата при получении.\n\n${end}`,
      buttons: [...(d.sitePublic === false ? [] : [{ text: "Оформить заказ", url: d.siteUrl.replace(/\/$/, "") + cartPath(id, qty, pointId, mount) }]), { text: "Изменить", cb: orderCb(id) }],
    },
    summary: `${tireName(t)}, ${qty} шт${mount ? ", с монтажом" : ""} · ${point.name} · ${rub(total)}`,
  };
}
