import "server-only";
import { headers } from "next/headers";
import { shared } from "./shared";

/** Простой лимит запросов в памяти процесса (на один сервер). За прокси — берём X-Forwarded-For от доверенного nginx. */
const hits = shared("hits", () => new Map<string, number[]>());

export async function clientIp(): Promise<string> {
  const h = await headers();
  // Заголовкам с IP верим только за своим прокси (nginx перезаписывает X-Real-IP): TRUST_PROXY=1.
  // Без прокси клиент может подставить любой X-Forwarded-For и обойти лимит.
  if (process.env.TRUST_PROXY !== "1") return "direct";
  return (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").pop() ?? "unknown").trim();
}

export const rateLimit = async (bucket: string, limit: number, windowMs: number): Promise<boolean> => hitLimit(`${bucket}:${await clientIp()}`, limit, windowMs);

/**
 * Лимит не по адресу, а по своему ключу — например, по номеру телефона: сменой IP не обойти,
 * и на чужой номер нельзя заказать поток платных SMS.
 */
export function hitLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    hits.set(key, arr);
    return false;
  }
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 10000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}

/** Телефон РФ → +7XXXXXXXXXX или null */
export function normPhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  const n = d.length === 11 && (d[0] === "7" || d[0] === "8") ? d.slice(1) : d.length === 10 ? d : null;
  return n && n[0] === "9" ? `+7${n}` : n && /^[3-8]/.test(n) ? `+7${n}` : null;
}

/** Убираем управляющие символы и обрезаем длину — данные идут в админку и в Tires Sync */
export const clean = (s: unknown, max = 200) =>
  String(s ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, max);
