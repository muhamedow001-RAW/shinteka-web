/**
 * Заявки «Перезвоните мне» и ночной режим звонков (владелец 07.12).
 * С 22:00 до 9:00 по Москве (UTC+3, как в Стамбуле) звонить с сайта нельзя: вместо набора номера —
 * окно «Сейчас поздно» с формой заявки. Файл общий для сервера и браузера — без server-only.
 */
export const TZ = "Europe/Moscow";
/** Окно, когда с сайта можно позвонить: с 9:00 до 22:00 */
export const CALL_WINDOW = { from: 9, to: 22 } as const;
/** Рабочие часы, которые видит покупатель */
export const WORK_HOURS = "ежедневно с 9:00 до 20:00";

export function mskHour(d: Date = new Date()): number {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(d));
  return h === 24 ? 0 : h;
}
export const isNight = (d: Date = new Date()) => {
  const h = mskHour(d);
  return h >= CALL_WINDOW.to || h < CALL_WINDOW.from;
};

export const CALLBACK_WHEN = { asap: "Как можно скорее", morning: "Утром", day: "Днём", evening: "Вечером" } as const;
export type CallbackWhen = keyof typeof CALLBACK_WHEN;
export const isWhen = (v: unknown): v is CallbackWhen => typeof v === "string" && v in CALLBACK_WHEN;

export const CALLBACK_STATUS = { new: "Новая", called: "Перезвонили", missed: "Не дозвонились", done: "Закрыта" } as const;
export type CallbackStatus = keyof typeof CALLBACK_STATUS;
export const isCallbackStatus = (v: unknown): v is CallbackStatus => typeof v === "string" && v in CALLBACK_STATUS;

export interface CallbackRequest {
  id: string;
  name?: string;
  phone: string;
  /** что хотел уточнить клиент — менеджер готовится к звонку */
  comment?: string;
  when: CallbackWhen;
  /** страница, с которой оставили заявку */
  page?: string;
  /** оставлена ночью (22:00–9:00) */
  night?: boolean;
  createdAt: string;
  status: CallbackStatus;
  /** номер задачи в Tires Sync, когда принята */
  tsId?: number;
}
