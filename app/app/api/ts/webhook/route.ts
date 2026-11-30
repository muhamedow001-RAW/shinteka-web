import { after } from "next/server";
import { z } from "zod";
import { HEADERS, LIMITS, type WebhookAck } from "@/lib/tires-sync/contract";
import { TsEventSchema } from "@/lib/tires-sync/schemas";
import { verifySignature } from "@/lib/tires-sync/signature";
import { applyWebhookEvent } from "@/lib/sync/webhook";
import { journal, markSeen, setSeen } from "@/lib/sync/events";

// Приём вебхуков Tires Sync → сайт (docs/integration-tires-sync.md, 3.3–3.4).
// Подпись HMAC-SHA256, окно ±300 с, дедупликация по X-TS-Event-Id, ответ сразу — применение в after().

const KNOWN = new Set(["catalog.changed", "offer.unavailable", "order.updated", "order.cancelled", "point.updated", "point.deleted", "booking.updated"]);
const Envelope = z.object({ id: z.string().uuid(), type: z.string().max(60) });

let lastRejectLog = 0;
const fail = (status: number) => Response.json({ ok: false }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  // несколько секретов через запятую — ротация без простоя
  const secrets = (process.env.TS_WEBHOOK_SECRET ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (secrets.length === 0) return fail(503);

  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > LIMITS.bodyMaxBytes) return fail(413);
  const raw = await req.text();
  if (Buffer.byteLength(raw) > LIMITS.bodyMaxBytes) return fail(413);

  const sig = verifySignature(secrets, req.headers.get(HEADERS.signature), raw);
  if (!sig.ok) {
    // не чаще раза в 10 с: поток мусора не вытеснит журнал и не нагрузит диск
    if (Date.now() - lastRejectLog > 10_000) {
      lastRejectLog = Date.now();
      after(() => journal({ kind: "webhook", type: "signature", result: "rejected", detail: sig.reason }));
    }
    return fail(401);
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail(400);
  }
  const env = Envelope.safeParse(json);
  const headerId = req.headers.get(HEADERS.eventId);
  if (!env.success || (headerId && headerId !== env.data.id)) return fail(400);

  const ack = (duplicate?: boolean): Response => {
    const body: WebhookAck = { ok: true, receivedAt: new Date().toISOString(), ...(duplicate ? { duplicate } : {}) };
    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  };

  // неизвестный тип с верной подписью — принять и не повторять (новые события TS не ломают сайт)
  if (!KNOWN.has(env.data.type)) {
    if (!(await markSeen(env.data.id))) await setSeen(env.data.id, "ignored");
    after(() => journal({ kind: "webhook", type: env.data.type, ref: env.data.id, result: "ignored", detail: "неизвестный тип" }));
    return ack();
  }

  const ev = TsEventSchema.safeParse(json);
  if (!ev.success) {
    after(() => journal({ kind: "webhook", type: env.data.type, ref: env.data.id, result: "invalid", detail: ev.error.issues[0]?.path.join(".") }));
    return fail(400);
  }

  const prev = await markSeen(ev.data.id);
  if (prev && prev !== "error") return ack(true);

  const event = ev.data;
  after(async () => {
    try {
      await applyWebhookEvent(event);
    } catch {
      // уже в журнале; TS повторит событие или догонит сверка
    }
  });
  return ack(prev === "error" ? true : undefined);
}
