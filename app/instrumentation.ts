// Next вызывает register() один раз при старте сервера.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.CATALOG_SOURCE !== "ts" || !process.env.TS_API_URL || !process.env.TS_API_KEY) return;
  const { startTsSyncLoop } = await import("./lib/sync/loop");
  startTsSyncLoop();
}
