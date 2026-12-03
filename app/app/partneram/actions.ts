"use server";
import { after } from "next/server";
import { buildNotice, notify, notifyConfigured } from "@/lib/notify";
import { SITE } from "@/lib/site";
import { getLeads, newId, saveLeads, transaction } from "@/lib/store";
import { clean, normPhone, rateLimit } from "@/lib/security";
import { PARTNER_KINDS, isKind, type PartnerLead } from "@/lib/partners";

export type LeadState = { ok: boolean; message: string; errors?: Record<string, string>; n?: number };

export async function createPartnerLead(_: LeadState, fd: FormData): Promise<LeadState> {
  const n = Date.now();
  if (String(fd.get("website") ?? "")) return { ok: true, message: "Спасибо! Заявка принята.", n }; // ловушка для ботов
  if (!(await rateLimit("partner", 5, 10 * 60_000))) return { ok: false, message: "Слишком много попыток. Позвоните нам — обсудим по телефону.", n };
  const kind = fd.get("kind");
  const name = clean(fd.get("name"), 60);
  const city = clean(fd.get("city"), 80);
  const phone = normPhone(String(fd.get("phone") ?? ""));
  const errors: Record<string, string> = {};
  if (!isKind(kind)) errors.kind = "Выберите, кто вы";
  if (name.length < 2) errors.name = "Укажите имя";
  if (city.length < 2) errors.city = "Укажите город";
  if (!phone) errors.phone = "Проверьте номер — нужен российский телефон";
  if (fd.get("consent") !== "on") errors.consent = "Нужно согласие на обработку данных";
  if (Object.keys(errors).length || !isKind(kind) || !phone) return { ok: false, message: "Проверьте поля формы", errors, n };
  const company = clean(fd.get("company"), 120);
  const points = clean(fd.get("points"), 60);
  const comment = clean(fd.get("comment"), 500);
  const lead: PartnerLead = {
    id: newId("P"), kind, name, city, phone,
    ...(company ? { company } : {}), ...(points ? { points } : {}), ...(comment ? { comment } : {}),
    createdAt: new Date().toISOString(), status: "new",
  };
  await transaction(async () => {
    const all = await getLeads();
    all.push(lead);
    await saveLeads(all);
  });
  if (notifyConfigured()) after(() => notify(buildNotice("lead", lead.id, `${PARTNER_KINDS[lead.kind]} · ${lead.city}`, SITE.url)));
  return { ok: true, message: `Заявка ${lead.id} принята. Свяжемся с вами по телефону, расскажем условия и откроем доступ к панели.`, n };
}
