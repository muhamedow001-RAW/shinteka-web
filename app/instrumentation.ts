// Next вызывает register() один раз при старте сервера.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { startIndexNow } = await import("./lib/indexnow");
  startIndexNow();
  const { startSocial } = await import("./lib/social");
  startSocial();
  const { startBotPolling } = await import("./lib/bot-poll");
  startBotPolling();
  if (process.env.CATALOG_SOURCE !== "ts" || !process.env.TS_API_URL || !process.env.TS_API_KEY) return;
  const { startTsSyncLoop } = await import("./lib/sync/loop");
  startTsSyncLoop();
}
