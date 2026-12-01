/**
 * Реквизиты оператора персональных данных (152-ФЗ) — для политики конфиденциальности и согласия.
 * Заполняет владелец в админке «Реквизиты». Пока не заполнены — страницы честно говорят, что реквизиты уточняются.
 */
export interface Legal {
  /** «ИП Иванов Иван Иванович» или «ООО „…“» */
  operator: string;
  inn: string;
  ogrn: string;
  address: string;
  /** почта для запросов по персональным данным и отзыва согласия */
  email: string;
}
export type LegalErrors = Partial<Record<keyof Legal, string>>;

export const EMPTY_LEGAL: Legal = { operator: "", inn: "", ogrn: "", address: "", email: "" };

const s = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function normalizeLegal(input: Record<string, unknown>): { data: Legal; errors: LegalErrors } {
  const data: Legal = {
    operator: s(input.operator, 200),
    // не обрезаем до нужной длины: лишняя цифра — ошибка, а не тихо исправленный номер
    inn: s(input.inn, 40).replace(/\D/g, "").slice(0, 20),
    ogrn: s(input.ogrn, 40).replace(/\D/g, "").slice(0, 20),
    address: s(input.address, 300),
    email: s(input.email, 120).toLowerCase(),
  };
  const errors: LegalErrors = {};
  if (data.inn && !/^(\d{10}|\d{12})$/.test(data.inn)) errors.inn = "ИНН — 10 цифр (ООО) или 12 (ИП)";
  if (data.ogrn && !/^(\d{13}|\d{15})$/.test(data.ogrn)) errors.ogrn = "ОГРН — 13 цифр, ОГРНИП — 15";
  if (data.email && !/^[^\s@<>"]+@[^\s@<>"]+\.[a-zа-я]{2,}$/i.test(data.email)) errors.email = "Проверьте адрес почты";
  return { data, errors };
}

/** Можно ли считать документы полными: без оператора, ИНН и почты — нет */
export const legalReady = (l: Legal) => Boolean(l.operator && l.inn && l.email);

/** Ключ выбора посетителя в localStorage: "all" — счётчики можно, "necessary" — только нужное для работы сайта */
export const CONSENT_KEY = "shinteka-cookie-consent";
