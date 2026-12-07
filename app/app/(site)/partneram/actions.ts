"use server";
import { after } from "next/server";
import { buildNotice, notify, notifyConfigured } from "@/lib/notify";
import { SITE } from "@/lib/site";
import { getLeads, newId, saveLeads, transaction } from "@/lib/store";
import { clean, normPhone, rateLimit } from "@/lib/security";
import { PARTNER_FORMATS, isFormat, type PartnerFormat, type PartnerLead } from "@/lib/partners";
import { tsConfig } from "@/lib/tires-sync/client";
import { enqueueLead, flushOutbox } from "@/lib/sync/outbox";

export type LeadState = { ok: boolean; message: string; errors?: Record<string, string>; n?: number };

/** Заявка партнёра (бриф 07.12): имя, телефон, точка и адрес, форматы → админка «Партнёры», уведомление, лид в «B2B-клиенты» TS */
export async function createPartnerLead(_: LeadState, fd: FormData): Promise<LeadState> {
  const n = Date.now();
  if (String(fd.get("website") ?? "")) return { ok: true, message: "Спасибо! Заявка принята.", n }; // ловушка для ботов
  if (!(await rateLimit("partner", 5, 10 * 60_000))) return { ok: false, message: "Слишком много попыток. Позвоните нам — обсудим по телефону.", n };
  const name = clean(fd.get("name"), 60);
  const address = clean(fd.get("address"), 160);
  const phone = normPhone(String(fd.get("phone") ?? ""));
  const formats = [...new Set(fd.getAll("format").filter(isFormat))] as PartnerFormat[];
  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Укажите имя";
  if (!phone) errors.phone = "Проверьте номер — нужен российский телефон";
  if (address.length < 3) errors.address = "Укажите точку и адрес";
  if (!formats.length) errors.format = "Отметьте хотя бы один формат";
  if (fd.get("consent") !== "on") errors.consent = "Нужно согласие на обработку данных";
  if (Object.keys(errors).length || !phone) return { ok: false, message: "Проверьте поля формы", errors, n };
  const comment = clean(fd.get("comment"), 500);
  const lead: PartnerLead = {
    id: newId("P"), name, phone, address, formats,
    ...(comment ? { comment } : {}),
    createdAt: new Date().toISOString(), status: "new",
  };
  await transaction(async () => {
    const all = await getLeads();
    all.push(lead);
    await saveLeads(all);
  });
  // в Telegram — без имени, телефона и адреса
  if (notifyConfigured()) after(() => notify(buildNotice("lead", lead.id, formats.map((f) => PARTNER_FORMATS[f]).join(", "), SITE.url)));
  if (tsConfig())
    after(async () => {
      await enqueueLead({ siteId: lead.id, name, phone, address, formats, comment: lead.comment, createdAt: lead.createdAt });
      await flushOutbox().catch(() => undefined);
    });
  return { ok: true, message: `Заявка ${lead.id} принята. Позвоним, ответим на вопросы и откроем доступ к личному кабинету.`, n };
}
