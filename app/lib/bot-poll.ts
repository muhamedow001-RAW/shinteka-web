import "server-only";
import { tgCall } from "./bot-telegram";
import { handleTgUpdate, type TgUpdate } from "./bot-update";
import { shared } from "./shared";

/**
 * Бот покупателей без публичного адреса: сервер сам забирает сообщения из Telegram. Работает и на домашнем компьютере,
 * и на сервере (вебхук тогда не нужен). Включается TELEGRAM_POLL=1 и только для отдельного бота продаж:
 * бот уведомлений владельца покупателям не отвечает.
 */
export const pollingOn = () => process.env.TELEGRAM_POLL === "1" && !!process.env.TELEGRAM_SHOP_BOT_TOKEN;
const sleep = (ms: number) => new Promise((r) => { setTimeout(r, ms).unref?.(); });

/** Один запрос новых сообщений. Возвращает, с какого продолжать; null — Telegram не ответил */
export async function pollOnce(offset: number, handle = handleTgUpdate): Promise<number | null> {
  const r = await tgCall<(TgUpdate & { update_id: number })[]>("getUpdates", { offset, timeout: 25, allowed_updates: ["message", "callback_query"] }, 35_000);
  if (!r) return null;
  for (const u of r) {
    offset = Math.max(offset, u.update_id + 1);
    await handle(u).catch((e) => console.warn("bot:", e instanceof Error ? e.message : e)); // одно плохое сообщение не останавливает бота
  }
  return offset;
}

export function startBotPolling() {
  const state = shared("bot.poll", () => ({ started: false }));
  if (state.started || !pollingOn()) return;
  state.started = true;
  void (async () => {
    // бот уже подключён в другом месте (вебхук панели Tires Sync) — не отбираем его и не меняем меню
    const hook = await tgCall<{ url?: string }>("getWebhookInfo", {});
    if (hook?.url) { console.warn("bot: у бота продаж уже есть вебхук, сайт его не опрашивает"); return; }
    await tgCall("setMyCommands", { commands: [{ command: "start", description: "Подобрать шины" }, { command: "adres", description: "Адреса и часы" }, { command: "montazh", description: "Цены на шиномонтаж" }, { command: "dostavka", description: "Доставка" }] });
    let offset = 0;
    for (;;) {
      const next = await pollOnce(offset);
      if (next === null) await sleep(10_000);
      else offset = next;
    }
  })();
}
