"use server";
import { after } from "next/server";
import { buildNotice, notify, notifyConfigured } from "@/lib/notify";
import { SITE } from "@/lib/site";
import { getCallbacks, newId, saveCallbacks, transaction } from "@/lib/store";
import { clean, hitLimit, normPhone, rateLimit } from "@/lib/security";
import { CALLBACK_WHEN, isNight, isWhen, type CallbackRequest } from "@/lib/callbacks";
import { tsConfig } from "@/lib/tires-sync/client";
import { enqueueCallback, flushOutbox } from "@/lib/sync/outbox";

export type CallbackState = { ok: boolean; message: string; errors?: Record<string, string>; n?: number };

/** Заявка «Перезвоните мне»: сохраняем → админка «Звонки», уведомление владельцу, задача в панели Tires Sync */
export async function createCallback(_: CallbackState, fd: FormData): Promise<CallbackState> {
  const n = Date.now();
  if (String(fd.get("website") ?? "")) return { ok: true, message: "Спасибо! Заявка принята.", n }; // ловушка для ботов
  if (!(await rateLimit("callback", 5, 10 * 60_000))) return { ok: false, message: "Слишком много заявок подряд. Попробуйте чуть позже.", n };
  const phone = normPhone(String(fd.get("phone") ?? ""));
  const errors: Record<string, string> = {};
  if (!phone) errors.phone = "Проверьте номер — нужен российский телефон";
  if (fd.get("consent") !== "on") errors.consent = "Нужно согласие на обработку данных";
  if (Object.keys(errors).length || !phone) return { ok: false, message: "Проверьте поля формы", errors, n };
  if (!hitLimit(`callback-phone:${phone}`, 3, 3600_000)) return { ok: true, message: "Заявка с этим номером уже есть — перезвоним.", n };
  const name = clean(fd.get("name"), 60);
  const comment = clean(fd.get("comment"), 500);
  const page = clean(fd.get("page"), 200);
  const w = fd.get("when");
  const night = isNight();
  const cb: CallbackRequest = {
    id: newId("C"), phone, when: isWhen(w) ? w : night ? "morning" : "asap",
    ...(name ? { name } : {}), ...(comment ? { comment } : {}), ...(page.startsWith("/") ? { page } : {}),
    ...(night ? { night } : {}), createdAt: new Date().toISOString(), status: "new",
  };
  await transaction(async () => {
    const all = await getCallbacks();
    all.push(cb);
    await saveCallbacks(all);
  });
  // в Telegram — без имени, телефона и комментария (персональные данные остаются у нас)
  if (notifyConfigured()) after(() => notify(buildNotice("callback", cb.id, `${CALLBACK_WHEN[cb.when]}${night ? " · оставлена ночью" : ""}`, SITE.url)));
  // задача в панели TS — как только прописан адрес и ключ API (этап 1 TS), не дожидаясь каталога из TS
  if (tsConfig())
    after(async () => {
      await enqueueCallback({ siteId: cb.id, phone: cb.phone, name: cb.name, comment: cb.comment, when: cb.when, night: Boolean(cb.night), page: cb.page, createdAt: cb.createdAt });
      await flushOutbox().catch(() => undefined);
    });
  return {
    ok: true,
    message: night
      ? "Заявка принята. Перезвоним утром, после 9:00."
      : "Заявка принята. Менеджер перезвонит в рабочее время — ежедневно с 9:00 до 20:00.",
    n,
  };
}
