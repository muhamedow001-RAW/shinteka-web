import "server-only";
import { randomBytes } from "node:crypto";
import http from "node:http";

/**
 * Сброс ISR-кеша витрины из фонового обмена с TS.
 * revalidatePath работает только внутри запроса (Route Handler / Server Function), а цикл обмена
 * (instrumentation → lib/sync/loop.ts) идёт вне запроса — поэтому он зовёт свою же ручку
 * POST /api/revalidate/ на 127.0.0.1 с токеном.
 * Токен: REVALIDATE_SECRET из env, иначе случайный на процесс (общий через globalThis — instrumentation
 * и обработчики маршрутов живут в одном процессе `next start`). Наружу токен не уходит.
 */
const KEY = Symbol.for("shinteka.revalidateToken");
type G = typeof globalThis & { [KEY]?: string };

export function revalidateToken(): string {
  const env = process.env.REVALIDATE_SECRET?.trim();
  if (env) return env;
  const g = globalThis as G;
  if (!g[KEY]) g[KEY] = randomBytes(32).toString("hex");
  return g[KEY];
}

export const REVALIDATE_HEADER = "x-revalidate-token";

/** POST на свой сервер. Свой http.Agent — мимо HTTPS_PROXY (сайт запускается с --use-env-proxy). */
export function requestSiteRevalidate(timeoutMs = 10_000): Promise<{ ok: boolean; detail: string }> {
  const port = Number(process.env.PORT) || 3000;
  return new Promise((resolve) => {
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        path: "/api/revalidate/",
        method: "POST",
        agent: new http.Agent({ keepAlive: false }),
        headers: { [REVALIDATE_HEADER]: revalidateToken(), "content-length": 0 },
        timeout: timeoutMs,
      },
      (res) => {
        res.resume();
        res.on("end", () => resolve({ ok: res.statusCode === 200, detail: `HTTP ${res.statusCode}` }));
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (e) => resolve({ ok: false, detail: e.message }));
    req.end();
  });
}
