/**
 * B2B-направление (владелец 03.12): шиномонтажи, мастера и продавцы шин — партнёры с особыми ценами,
 * онлайн-панелью своих точек и заказом из неё с доставкой за 1–2 дня. Сайт собирает заявки; панель — Tires Sync.
 */
export const PARTNER_KINDS = {
  service: "Шиномонтаж (владелец точки)",
  master: "Мастер шиномонтажа",
  seller: "Магазин или продавец шин",
  other: "Другое",
} as const;
export type PartnerKind = keyof typeof PARTNER_KINDS;

export const LEAD_STATUS = { new: "Новая", contacted: "Связались", approved: "Подключён", declined: "Отказ" } as const;
export type LeadStatus = keyof typeof LEAD_STATUS;

export interface PartnerLead {
  id: string;
  kind: PartnerKind;
  name: string;
  company?: string;
  city: string;
  phone: string;
  /** сколько точек или постов, свободным текстом */
  points?: string;
  comment?: string;
  createdAt: string;
  status: LeadStatus;
  /** индивидуальные условия — задаёт владелец в админке после звонка */
  terms?: PartnerTerms;
}

/** Скидка от розничной цены (на сайте — «до 17%»), куда возим, заметка */
export interface PartnerTerms { discount: number; delivery: "point" | "address"; note: string }
export const MAX_DISCOUNT = 30;
export const DELIVERY = { point: "В наш пункт выдачи", address: "На адрес партнёра" } as const;

export function normalizeTerms(input: Record<string, unknown>): PartnerTerms | null {
  const d = Number(String(input.discount ?? "").replace(",", "."));
  if (!Number.isFinite(d) || d < 0 || d > MAX_DISCOUNT) return null;
  const delivery = input.delivery === "address" ? "address" : "point";
  // без управляющих символов (код 0–31 и 127)
  const note = Array.from(String(input.note ?? "")).map((c) => (c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? " " : c)).join("").trim().slice(0, 300);
  return { discount: Math.round(d * 10) / 10, delivery, note };
}

export const isKind = (v: unknown): v is PartnerKind => typeof v === "string" && v in PARTNER_KINDS;
export const isLeadStatus = (v: unknown): v is LeadStatus => typeof v === "string" && v in LEAD_STATUS;
