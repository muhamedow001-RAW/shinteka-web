/**
 * B2B-раздел «Партнёрам» — общие цифры и ссылки.
 * Проценты — бриф владельца 07.12 (claude-workspace/projects/tires-sync/plans/2026-12-07-b2b-site-brief.md).
 * Средняя цена шины — наши заказы 23.10–26.11.2026: 10 276 ₽ (plans/2026-12-07-b2b-growth.md), округлено до 10 300 ₽.
 * Владелец 23.12: проценты показывать неброско, а крупно — сколько это в рублях от нашего среднего заказа.
 * Не писать: наш заработок, потолок ₽ за выданную шину, сумму бонуса за переданного клиента (не утверждена для сайта).
 */
export const AVG_TIRE = 10_300;
export const SET = 4;

export const SELL_TIERS = [
  { from: 0, to: 11, pct: 2 },
  { from: 12, to: 35, pct: 3 },
  { from: 36, to: null, pct: 4 },
] as const;

export const PICKUP_TIERS = [
  { from: 0, to: 35, pct: 1 },
  { from: 36, to: 99, pct: 1.25 },
  { from: 100, to: null, pct: 1.5 },
] as const;

/** ₽ с комплекта из 4 шин средней цены, округление до 10 ₽ */
export const perSet = (pct: number) => Math.round((AVG_TIRE * SET * pct) / 100 / 10) * 10;
export const rub = (n: number) => `${n.toLocaleString("ru-RU").replace(/\u00a0/g, " ")} ₽`.replace(/ (?=₽)/, "\u00a0");
export const pctText = (p: number) => `${String(p).replace(".", ",")} %`;
export const range = (t: { from: number; to: number | null }) => (t.to === null ? `${t.from} и больше` : `${t.from}–${t.to}`);

export const SELL_MAX = perSet(SELL_TIERS[2].pct);
export const PICKUP_MAX = perSet(PICKUP_TIERS[2].pct);

/** Вход в кабинет партнёра — панель Tires Sync (/shop, закрыт входом). Берём адрес из TS_API_URL; нет его — кнопку не показываем. */
export function cabinetUrl(): string | null {
  const api = process.env.B2B_CABINET_URL || process.env.TS_API_URL;
  if (!api) return null;
  try {
    const u = new URL(api);
    return process.env.B2B_CABINET_URL ? u.toString() : `${u.origin}/shop`;
  } catch {
    return null;
  }
}

export const B2B_PAGES = [
  { href: "/partneram/shinomontazham/", title: "Шиномонтажам и СТО", short: "Шиномонтажам" },
  { href: "/partneram/bez-sklada/", title: "Продажа шин без склада", short: "Без склада" },
  { href: "/partneram/punkt-vydachi/", title: "Пункт выдачи шин", short: "Пункт выдачи" },
] as const;

/** Подстановки в текстах раздела (lib/texts/pages/business.ts) */
export const B2B_VARS = { "выгода": rub(SELL_MAX), "доход выдачи": rub(PICKUP_MAX) };
