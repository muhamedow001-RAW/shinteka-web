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
}

export const isKind = (v: unknown): v is PartnerKind => typeof v === "string" && v in PARTNER_KINDS;
export const isLeadStatus = (v: unknown): v is LeadStatus => typeof v === "string" && v in LEAD_STATUS;
