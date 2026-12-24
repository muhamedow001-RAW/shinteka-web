import "server-only";
import { notify, notifyConfigured } from "../notify";
import { ts } from "../tires-sync/client";
import { FILES, readJson, updateJson } from "./files";

/**
 * Свежесть остатков. Связь с Tires Sync может быть исправной, а сами остатки там — стоять: 21–25.12.2026 панель отвечала,
 * но четыре дня отдавала одни и те же данные, и «обмен прошёл» этого не показывал. Поэтому после каждого обмена
 * спрашиваем, когда остатки обновлялись в самой Tires Sync, и предупреждаем владельца — один раз на остановку, днём.
 */
export interface StockState { stockAt?: string; staleNotified?: string }
export const STALE_MS = 12 * 3600e3;

export const isStale = (stockAt: string | undefined, now = Date.now()): boolean => !!stockAt && now - Date.parse(stockAt) > STALE_MS;
export const readStockAt = async (): Promise<string | undefined> => (await readJson<StockState>(FILES.state, {})).stockAt;

const msk = (at: string | number, o: Intl.DateTimeFormatOptions) => new Date(at).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", ...o });
export const stockText = (stockAt: string) => msk(stockAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export async function checkStock(now = Date.now(), send = notify): Promise<void> {
  const { stockAt } = await ts.health();
  const prev = await readJson<StockState>(FILES.state, {});
  const hour = new Date(now + 3 * 3600e3).getUTCHours();
  const tell = isStale(stockAt, now) && prev.staleNotified !== stockAt && hour >= 9 && hour < 21 && notifyConfigured();
  const sent = tell && (await send(`Остатки и цены на сайте не обновляются: последние данные Tires Sync — ${stockText(stockAt)} (МСК). Сайт показывает старое наличие. Проверьте обмен с поставщиком в Tires Sync.`));
  // заказы пишут в этот же файл — меняем только свои поля
  await updateJson<StockState>(FILES.state, {}, (s) => ({ ...s, stockAt, ...(sent ? { staleNotified: stockAt } : {}) }));
}
