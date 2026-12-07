"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { normalizeIntegrations, type IntegrationErrors, type Integrations } from "@/lib/integrations";
import { saveIntegrations } from "@/lib/store";
import { deltaSync, fullSync, syncOrders, catalogSource } from "@/lib/sync";
import { flushOutbox, retryFailed } from "@/lib/sync/outbox";
import { errText } from "@/lib/sync/catalog";
import { notify, notifyConfigured } from "@/lib/notify";
import type { AdminState } from "../actions";

/** values — что ввели: React сбрасывает форму после отправки, показываем введённое снова */
export type IntegrationState = { ok: boolean; message: string; errors?: IntegrationErrors; values?: Integrations; n?: number };

export async function saveIntegrationsForm(_: IntegrationState, fd: FormData): Promise<IntegrationState> {
  await requireAdmin();
  const { data, errors } = normalizeIntegrations(Object.fromEntries(fd.entries()));
  const n = Date.now();
  if (Object.keys(errors).length) return { ok: false, message: "Проверьте поля, отмеченные красным", errors, values: data, n };
  await saveIntegrations(data);
  revalidatePath("/", "layout");
  return { ok: true, message: "Сохранено — счётчики подключены на всех страницах", values: data, n };
}


/** «Обменяться сейчас»: каталог (дельта или целиком), статусы заказов, очередь исходящих — то же, что фоновый цикл раз в 15 мин */
export async function syncNow(full: boolean): Promise<AdminState> {
  await requireAdmin();
  if (catalogSource() !== "ts") return { ok: false, message: "Tires Sync не подключён (каталог на демо-данных)" };
  try {
    const c = full ? await fullSync() : await deltaSync();
    const o = await syncOrders();
    const q = await flushOutbox();
    revalidatePath("/", "layout");
    const cat = c.mode === "full" ? `каталог загружен целиком: ${c.total} позиций` : `каталог: изменилось ${c.changed}, снято ${c.removed}`;
    return { ok: q.failed === 0, message: `Обмен выполнен — ${cat}; заказов обновлено ${o.applied}; отправлено в TS ${q.acked}${q.failed ? `, не отправлено ${q.failed}` : ""}` };
  } catch (e) {
    return { ok: false, message: `Обмен не удался: ${errText(e)}` };
  }
}

export async function retryOutbox(): Promise<AdminState> {
  await requireAdmin();
  const n = await retryFailed();
  if (!n) return { ok: true, message: "Неотправленных нет" };
  const q = await flushOutbox();
  revalidatePath("/admin", "layout");
  return { ok: q.failed === 0, message: `Повторили ${n}: отправлено ${q.acked}${q.failed ? `, снова не дошло ${q.failed}` : ""}` };
}

/** Пробное уведомление вам в Telegram — без данных клиентов */
export async function testNotify(): Promise<AdminState> {
  await requireAdmin();
  if (!notifyConfigured()) return { ok: false, message: "Telegram не подключён: нет TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в настройках сервера" };
  const ok = await notify("Шинтека: пробное уведомление из админки — связь работает.");
  return ok ? { ok, message: "Пробное сообщение отправлено — проверьте Telegram" } : { ok, message: "Telegram не ответил — проверьте токен, чат и доступ сервера к api.telegram.org" };
}
