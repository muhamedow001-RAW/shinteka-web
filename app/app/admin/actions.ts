"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { pushNoticesToTs, refreshCustomerStatus } from "@/lib/order-notify";
import { z } from "zod";
import { ADMIN_COOKIE, checkPassword, makeToken, passwordProblem, requireAdmin, revokeToken, setAdminPassword } from "@/lib/auth";
import { getBookings, getLeads, getOrders, getPoints, saveBookings, saveLeads, saveOrders, savePoints, transaction } from "@/lib/store";
import { LEAD_STATUS, isLeadStatus } from "@/lib/partners";
import { CALLBACK_STATUS, isCallbackStatus } from "@/lib/callbacks";
import { ORDER_STATUS_LABEL, isOrderStatus } from "@/lib/admin-stats";
import { getCallbacks, isBackupFile, restoreBackup, saveCallbacks } from "@/lib/store";
import { clean, hitLimit, rateLimit } from "@/lib/security";
import { cancelFromAdmin, catalogSource, flushOutbox, getTsOrderState } from "@/lib/sync";
import type { Booking, Order, Point } from "@/lib/types";

export type AdminState = { ok: boolean; message: string; errors?: Record<string, string>; /** принято, но подтвердится позже (отмена в Tires Sync) */ pending?: boolean };

export async function login(_: AdminState, fd: FormData): Promise<AdminState> {
  if (!(await rateLimit("admin-login", 5, 15 * 60_000))) return { ok: false, message: "Слишком много попыток. Подождите 15 минут." };
  // общий предел на весь сайт: перебор с множества адресов. Высокий, чтобы чужие попытки не закрыли вход владельцу
  if (!hitLimit("admin-login:all", 200, 15 * 60_000)) return { ok: false, message: "Слишком много попыток. Подождите 15 минут." };
  if (!checkPassword(String(fd.get("password") ?? ""))) return { ok: false, message: "Неверный пароль" };
  const token = makeToken();
  if (!token) return { ok: false, message: "Вход не настроен: задайте ADMIN_SECRET (≥32 символа) и ADMIN_PASSWORD" };
  (await cookies()).set(ADMIN_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 12 * 3600 });
  redirect("/admin/");
}

export async function logout() {
  const jar = await cookies();
  revokeToken(jar.get(ADMIN_COOKIE)?.value);
  jar.delete(ADMIN_COOKIE);
  redirect("/admin/vhod/");
}

const slugRe = /^[a-z0-9-]{2,40}$/;
const RESERVED_POINT_SLUGS = ["ceny"];
const PointSchema = z.object({
  id: z.string().max(40).optional(),
  name: z.string().min(2, "Название от 2 символов").max(60),
  // ceny — страница прайса /shinomontazh/ceny/, точка с таким адресом была бы недоступна
  slug: z.string().regex(slugRe, "Латиница, цифры и дефис, 2–40 символов").refine((x) => !RESERVED_POINT_SLUGS.includes(x), "Этот адрес занят страницей сайта"),
  address: z.string().min(5, "Укажите адрес").max(200),
  lat: z.coerce.number().min(55, "Широта вне СПб/ЛО").max(62, "Широта вне СПб/ЛО"),
  lng: z.coerce.number().min(26, "Долгота вне СПб/ЛО").max(36, "Долгота вне СПб/ЛО"),
  phone: z.string().min(5).max(30),
  hours: z.string().min(3).max(80),
  posts: z.coerce.number().int().min(1).max(20),
  active: z.boolean(),
  note: z.string().max(200).optional(),
});

export async function savePoint(_: AdminState, fd: FormData): Promise<AdminState> {
  await requireAdmin();
  const raw = Object.fromEntries(["id", "name", "slug", "address", "lat", "lng", "phone", "hours", "posts", "note"].map((k) => [k, (fd.get(k) as string | null) ?? undefined]));
  const p = PointSchema.safeParse({ ...raw, id: raw.id || undefined, note: raw.note || undefined, active: fd.get("active") === "on" });
  if (!p.success) {
    const errors: Record<string, string> = {};
    for (const i of p.error.issues) errors[String(i.path[0])] ??= i.message;
    return { ok: false, message: "Проверьте поля", errors };
  }
  const d = p.data;
  const list = await getPoints();
  if (list.some((x) => x.slug === d.slug && x.id !== d.id)) return { ok: false, message: "Такой адрес страницы уже есть", errors: { slug: "Занято другой точкой" } };
  const point: Point = {
    id: d.id ?? d.slug,
    slug: d.slug,
    name: clean(d.name, 60),
    address: clean(d.address),
    lat: d.lat,
    lng: d.lng,
    phone: clean(d.phone, 30),
    hours: clean(d.hours, 80),
    posts: d.posts,
    active: d.active,
    note: d.note ? clean(d.note) : undefined,
  };
  if (!d.id && list.some((x) => x.id === point.id)) return { ok: false, message: "Точка с таким id уже есть", errors: { slug: "Занято" } };
  const next = d.id ? list.map((x) => (x.id === d.id ? point : x)) : [...list, point];
  await savePoints(next);
  revalidatePath("/", "layout");
  return { ok: true, message: d.id ? "Сохранено" : "Точка добавлена — она уже на карте и в записи" };
}

export async function setPointActive(id: string, active: boolean) {
  await requireAdmin();
  const list = await getPoints();
  await savePoints(list.map((x) => (x.id === id ? { ...x, active } : x)));
  revalidatePath("/", "layout");
}

const BOOKING_STATUS = ["new", "confirmed", "done", "cancelled"] as const;
export async function setBookingStatus(id: string, status: Booking["status"]) {
  await requireAdmin();
  if (!BOOKING_STATUS.includes(status)) return;
  const list = await getBookings();
  await saveBookings(list.map((b) => (b.id === id ? { ...b, status } : b)));
  revalidatePath("/admin/zapisi/");
}

export async function setLeadStatus(id: string, status: string): Promise<AdminState> {
  await requireAdmin();
  if (!isLeadStatus(status)) return { ok: false, message: "Неизвестный статус" };
  let found = false;
  await transaction(async () => {
    const list = await getLeads();
    found = list.some((l) => l.id === id);
    await saveLeads(list.map((l) => (l.id === id ? { ...l, status } : l)));
  });
  revalidatePath("/admin", "layout");
  return found ? { ok: true, message: `Заявка ${id}: «${LEAD_STATUS[status]}»` } : { ok: false, message: "Заявка не найдена — обновите страницу" };
}

export async function setCallbackStatus(id: string, status: string): Promise<AdminState> {
  await requireAdmin();
  if (!isCallbackStatus(status)) return { ok: false, message: "Неизвестный статус" };
  let found = false;
  await transaction(async () => {
    const list = await getCallbacks();
    found = list.some((c) => c.id === id);
    await saveCallbacks(list.map((c) => (c.id === id ? { ...c, status } : c)));
  });
  revalidatePath("/admin", "layout");
  return found ? { ok: true, message: `Заявка ${id}: «${CALLBACK_STATUS[status]}»` } : { ok: false, message: "Заявка не найдена — обновите страницу" };
}

export async function setOrderStatus(id: string, status: Order["status"]): Promise<AdminState> {
  await requireAdmin();
  if (!isOrderStatus(status)) return { ok: false, message: "Неизвестный статус" };
  let found = (await getOrders()).some((o) => o.id === id);
  if (!found) return { ok: false, message: "Заказ не найден — обновите страницу" };
  // заказ уже в Tires Sync: главный статус там. Меняя его только здесь, мы бы обманули и клиента, и себя
  if (catalogSource() === "ts") {
    if (status === "cancelled") {
      if ((await cancelFromAdmin(id)) === "ts") {
        after(() => flushOutbox());
        return { ok: false, pending: true, message: `Отмена заказа ${id} отправлена в Tires Sync. Статус изменится, когда там подтвердят` };
      }
    } else if ((await getTsOrderState(id))?.tsId) return { ok: false, message: "Этот заказ ведётся в Tires Sync — поменяйте статус там, на сайт он придёт сам" };
  }
  await transaction(async () => {
    const list = await getOrders();
    found = list.some((o) => o.id === id);
    await saveOrders(list.map((o) => (o.id === id ? { ...o, status } : o)));
  });
  if (!found) return { ok: false, message: "Заказ не найден — обновите страницу" };
  // покупателю: история статусов с датой и временем + уведомления (Telegram, Макс, SMS)
  after(() => refreshCustomerStatus(id));
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Заказ ${id}: «${ORDER_STATUS_LABEL[status]}»` };
}

/** Менеджер сообщил клиенту по телефону (например, что заказ готов к выдаче) — отметка в журнале */
export async function markOrderCalled(id: string) {
  await requireAdmin();
  let call: NonNullable<Order["notices"]>[number] | undefined;
  await transaction(async () => {
    const list = await getOrders();
    const o = list.find((x) => x.id === id);
    if (!o) return;
    const n = { ch: "call" as const, s: o.history?.at(-1)?.s ?? "", ok: true, at: new Date().toISOString() };
    o.notices = [...(o.notices ?? []), n];
    await saveOrders(list);
    call = n;
  });
  // и в панель Tires Sync
  if (call) { const c = call; after(() => pushNoticesToTs(id, [c])); }
  revalidatePath("/admin/zakazy/");
}

/** Откат файла настроек к сохранённой версии (data/backups). Текущая версия тоже сохраняется. */
export async function restoreVersion(_: AdminState, fd: FormData): Promise<AdminState> {
  await requireAdmin();
  const file = String(fd.get("file") ?? "");
  const id = String(fd.get("id") ?? "");
  if (!isBackupFile(file)) return { ok: false, message: "Неизвестный файл настроек" };
  if (!(await restoreBackup(file, id))) return { ok: false, message: "Версия не найдена — обновите страницу" };
  revalidatePath("/", "layout");
  return { ok: true, message: "Версия возвращена — сайт уже с ней. Отменить можно тем же списком версий" };
}

export type PasswordState = AdminState & { n?: number };

/** Смена пароля входа: текущий + новый дважды. Остальные сессии выходят, эта получает новую куку. */
export async function changePassword(_: PasswordState, fd: FormData): Promise<PasswordState> {
  await requireAdmin();
  const n = Date.now();
  if (!(await rateLimit("admin-password", 5, 15 * 60_000))) return { ok: false, message: "Слишком много попыток. Подождите 15 минут.", n };
  const cur = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const again = String(fd.get("again") ?? "");
  const errors: Record<string, string> = {};
  if (!checkPassword(cur)) errors.current = "Текущий пароль не подходит";
  const problem = passwordProblem(next);
  if (problem) errors.next = problem;
  else if (next === cur) errors.next = "Новый пароль совпадает с текущим";
  if (next !== again) errors.again = "Пароли не совпадают";
  if (Object.keys(errors).length) return { ok: false, message: "Пароль не изменён — проверьте поля", errors, n };
  setAdminPassword(next);
  const token = makeToken();
  if (token) (await cookies()).set(ADMIN_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 12 * 3600 });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Пароль изменён. На других устройствах нужно войти заново", n };
}
