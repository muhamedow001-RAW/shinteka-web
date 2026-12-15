"use server";
import { after } from "next/server";
import { z } from "zod";
import { catalog } from "@/lib/catalog";
import { mountForWheel, tireKind } from "@/lib/prices";
import { SLOT_TIMES, bookingDays, busySlots, getBookings, getDelivery, getOrders, getPoints, getPrices, newId, saveBookings, saveOrders, transaction } from "@/lib/store";
import { clean, normPhone, rateLimit } from "@/lib/security";
import { bookingOnline } from "@/lib/site";
import type { Order } from "@/lib/types";
import { catalogSource, enqueueOrder, flushOutbox } from "@/lib/sync";
import { buildNotice, notify, notifyConfigured } from "@/lib/notify";
import { followLinks, newOrderToken, notifyCreated, orderPath } from "@/lib/order-notify";
import { smsConfigured } from "@/lib/sms";
import { SITE } from "@/lib/site";

export type FormState = { ok: boolean; message: string; id?: string; errors?: Record<string, string>; url?: string; follow?: { tg: string; max: string } };


const BookingSchema = z.object({
  pointId: z.string().min(1).max(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().refine((t) => SLOT_TIMES.includes(t), "Выберите время"),
  name: z.string().min(2, "Укажите имя").max(60),
  phone: z.string().max(30),
  car: z.string().max(80).optional(),
  diameter: z.coerce.number().int().min(12).max(24).optional(),
  website: z.string().max(0).optional(), // ловушка для ботов: поле скрыто, человек его не заполнит
  consent: z.literal("on", { message: "Нужно согласие на обработку данных" }),
});

export async function createBooking(_: FormState, fd: FormData): Promise<FormState> {
  if (!bookingOnline()) return { ok: false, message: "Онлайн-записи пока нет — приезжайте на точку в часы работы или позвоните." };
  if (!(await rateLimit("booking", 5, 10 * 60_000))) return { ok: false, message: "Слишком много попыток. Попробуйте через 10 минут или позвоните нам." };
  const raw = Object.fromEntries(["pointId", "date", "time", "name", "phone", "car", "diameter", "website", "consent"].map((k) => [k, fd.get(k) ?? undefined]));
  if (raw.diameter === "") delete raw.diameter;
  if (raw.car === "") delete raw.car;
  const p = BookingSchema.safeParse(raw);
  const errors: Record<string, string> = {};
  if (!p.success) for (const i of p.error.issues) errors[String(i.path[0])] ??= i.message.startsWith("Invalid") || i.message.startsWith("Too") ? "Проверьте поле" : i.message;
  const phone = normPhone(String(raw.phone ?? ""));
  if (!phone) errors.phone = "Проверьте номер — нужен российский телефон";
  if (!p.success || !phone) return { ok: false, message: "Проверьте поля формы", errors };
  const b = p.data;
  const { days, nowHour } = bookingDays(31);
  if (b.date === days[0] && +b.time.slice(0, 2) <= nowHour) return { ok: false, message: "Это время уже прошло — выберите другое", errors: { time: "Прошло" } };
  if (b.date < days[0] || b.date > days[30]) return { ok: false, message: "Можно записаться на 30 дней вперёд", errors: { date: "Выберите дату в ближайшие 30 дней" } };
  const point = (await getPoints()).find((x) => x.id === b.pointId && x.active);
  if (!point) return { ok: false, message: "Точка недоступна", errors: { pointId: "Выберите точку" } };
  // проверка слота и запись — одной транзакцией, чтобы два клиента не заняли одно время
  const id = newId("Z");
  const taken = await transaction(async () => {
    if ((await busySlots(point.id, b.date)).includes(b.time)) return true;
    const list = await getBookings();
    list.push({ id, pointId: point.id, date: b.date, time: b.time, name: clean(b.name, 60), phone, car: b.car ? clean(b.car, 80) : undefined, diameter: b.diameter, createdAt: new Date().toISOString(), status: "new" });
    await saveBookings(list);
    return false;
  });
  if (taken) return { ok: false, message: "Это время уже заняли — выберите другое", errors: { time: "Занято" } };
  return { ok: true, id, message: `Записали: ${point.name}, ${new Date(b.date).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })} в ${b.time}. Номер записи ${id}. Мы свяжемся с вами по указанному телефону.` };
}

const OrderSchema = z.object({
  lines: z.array(z.object({ tireId: z.string().max(20), qty: z.number().int().min(1).max(20) })).min(1).max(20),
  pointId: z.string().max(40),
  withMounting: z.boolean(),
  mountingService: z.enum(["replace", "assemble"]).optional(),
  delivery: z.object({ zoneId: z.string().max(20), address: z.string().max(200) }).optional(),
  name: z.string().min(2, "Укажите имя").max(60),
  phone: z.string().max(30),
  comment: z.string().max(500).optional(),
  consent: z.literal(true, { message: "Нужно согласие на обработку данных" }),
});

export async function createOrder(input: unknown): Promise<FormState> {
  if (!(await rateLimit("order", 5, 10 * 60_000))) return { ok: false, message: "Слишком много попыток. Позвоните нам — оформим по телефону." };
  const p = OrderSchema.safeParse(input);
  const errors: Record<string, string> = {};
  if (!p.success) for (const i of p.error.issues) errors[String(i.path[0])] ??= i.message.startsWith("Invalid") || i.message.startsWith("Too") ? "Проверьте поле" : i.message;
  const phone = normPhone(String((input as { phone?: string })?.phone ?? ""));
  if (!phone) errors.phone = "Проверьте номер — нужен российский телефон";
  if (!p.success || !phone) return { ok: false, message: "Проверьте поля формы", errors };
  const o = p.data;
  const point = (await getPoints()).find((x) => x.id === o.pointId && x.active);
  if (!point) return { ok: false, message: "Выберите точку получения", errors: { pointId: "Выберите точку" } };
  // цену и наличие берём только с сервера — цене из браузера не доверяем
  const lines = [];
  const prices = await getPrices();
  const service = o.mountingService ?? "replace";
  let mountingPrice = 0;
  // одна шина несколькими строками — складываем, иначе проверку остатка можно обойти
  const merged = new Map<string, number>();
  for (const l of o.lines) merged.set(l.tireId, (merged.get(l.tireId) ?? 0) + l.qty);
  for (const [tireId, qty] of merged) {
    const l = { tireId, qty };
    const t = catalog().find((x) => x.id === l.tireId);
    if (!t) return { ok: false, message: "Товар из корзины больше не продаётся — обновите корзину" };
    const avail = t.stock.reduce((a, s) => a + s.qty, 0);
    if (l.qty > avail) return { ok: false, message: `${t.brand} ${t.model}: доступно только ${avail} шт` };
    lines.push({ tireId: t.id, qty: l.qty, price: t.price });
    if (o.withMounting) mountingPrice += l.qty * mountForWheel(prices, service, tireKind(t), t.diameter, t.lightTruck);
  }
  let delivery: Order["delivery"];
  if (o.delivery) {
    if (o.withMounting) return { ok: false, message: "Шиномонтаж — только при самовывозе с точки" };
    const zone = (await getDelivery()).zones.find((x) => x.id === o.delivery!.zoneId);
    if (!zone) return { ok: false, message: "Выберите зону доставки", errors: { delivery: "Выберите зону" } };
    const address = clean(o.delivery.address, 200);
    if (address.length < 5) return { ok: false, message: "Укажите адрес доставки", errors: { address: "Укажите адрес" } };
    delivery = { zoneId: zone.id, zoneName: zone.name, price: zone.price, address };
  }
  const total = lines.reduce((a, l) => a + l.qty * l.price, 0) + mountingPrice + (delivery?.price ?? 0);
  const order: Order = {
    id: newId("W"), lines, pointId: point.id, withMounting: o.withMounting, ...(o.withMounting ? { mountingService: service } : {}), mountingPrice, ...(delivery ? { delivery } : {}), total,
    name: clean(o.name, 60), phone, comment: o.comment ? clean(o.comment, 500) : undefined,
    createdAt: new Date().toISOString(), status: "new",
    token: newOrderToken(), history: [{ s: "accepted", at: new Date().toISOString() }],
  };
  await transaction(async () => {
    const all = await getOrders();
    all.push(order);
    await saveOrders(all);
  });
  // Передача в Tires Sync (docs/integration-site-side.md): очередь с повторами, отправка после ответа клиенту.
  // Пока владелец не решил иначе, заказы уходят с меткой test (TS_ORDERS_LIVE не задан) — поставщику не передаются.
  if (catalogSource() === "ts") {
    await enqueueOrder(order);
    after(() => flushOutbox());
  }
  // уведомление владельцу — после ответа клиенту, без имени и телефона
  if (notifyConfigured()) after(() => notify(buildNotice("order", order.id, `${total.toLocaleString("ru-RU")} ₽ · ${delivery ? `доставка, ${delivery.zoneName}` : point.name}${o.withMounting ? " · с монтажом" : ""}`, SITE.url)));
  // покупателю — SMS «принят» со ссылкой на заказ (если SMS подключены)
  if (smsConfigured()) after(() => notifyCreated(order.id));
  return { ok: true, id: order.id, message: `Заказ ${order.id} принят. Сумма ${total.toLocaleString("ru-RU")} ₽.`, url: orderPath(order), follow: followLinks(order) };
}

export async function getBusy(pointId: string, date: string): Promise<string[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || pointId.length > 40) return [];
  return busySlots(pointId, date);
}
