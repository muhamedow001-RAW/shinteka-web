import { readLimited } from "@/lib/body";
import { safeEqualSecret } from "@/lib/tires-sync/signature";
import { deltaSync, fullSync, syncOrders } from "@/lib/sync/catalog";
import { errText } from "@/lib/sync/catalog";
import { flushOutbox } from "@/lib/sync/outbox";

// Ручка для cron: POST /api/ts/sync, заголовок Authorization: Bearer <CRON_SECRET> (или X-Cron-Secret).
// Тело (необязательно): {"full": true} — полный каталог (раз в сутки), {"orders": false}, {"outbox": false}.
// Рекомендуемое расписание: каждые 15 мин — без тела; 04:50 — {"full": true}.

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const auth = req.headers.get("authorization") ?? "";
  const given = auth.startsWith("Bearer ") ? auth.slice(7).trim() : (req.headers.get("x-cron-secret") ?? "").trim();
  if (!secret || !safeEqualSecret(given, secret)) return Response.json({ ok: false }, { status: 401 });

  let opts: { full?: boolean; orders?: boolean; outbox?: boolean; catalog?: boolean } = {};
  try {
    const text = await readLimited(req, 1000);
    if (text === null) return Response.json({ ok: false }, { status: 413 });
    const parsed: unknown = text ? JSON.parse(text) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return Response.json({ ok: false }, { status: 400 });
    opts = parsed;
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }

  const out: Record<string, unknown> = {};
  let errors = 0;
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      out[name] = await fn();
    } catch (e) {
      errors++;
      out[name] = { error: errText(e) };
    }
  };
  if (opts.catalog !== false) await step("catalog", () => (opts.full === true ? fullSync() : deltaSync()));
  if (opts.orders !== false) await step("orders", () => syncOrders());
  if (opts.outbox !== false) await step("outbox", () => flushOutbox());
  return Response.json({ ok: errors === 0, ...out }, { status: errors ? 502 : 200, headers: { "Cache-Control": "no-store" } });
}
