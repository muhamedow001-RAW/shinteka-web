import "server-only";
import { headers } from "next/headers";
import { shared } from "./shared";

/** Простой лимит запросов в памяти процесса (на один сервер). За прокси — берём X-Forwarded-For от доверенного nginx. */
const hits = shared("hits", () => new Map<string, number[]>());
const sweep = shared("hits-sweep", () => ({ at: 0 }));

/**
 * IPv6 → сеть /64: столько адресов провайдер даёт одному абоненту, и по полному адресу лимит обходился бы перебором.
 * IPv4 и IPv4 внутри IPv6 (::ffff:1.2.3.4) остаются как есть.
 */
export function ipKey(ip: string): string {
  const v4 = /^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (v4) return v4[1];
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.toLowerCase().split("%")[0].split("::");
  const a = head ? head.split(":") : [];
  const b = tail ? tail.split(":") : [];
  const full = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return `${full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  // Заголовкам с IP верим только за своим прокси (nginx перезаписывает X-Real-IP): TRUST_PROXY=1.
  // Без прокси клиент может подставить любой X-Forwarded-For и обойти лимит.
  if (process.env.TRUST_PROXY !== "1") return "direct";
  return ipKey((h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").pop() ?? "unknown").trim());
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
  // полный обход — не чаще раза в минуту: при потоке разных адресов он сам стал бы нагрузкой. Самое длинное окно — час
  if (hits.size > 10000 && now - sweep.at > 60_000) {
    sweep.at = now;
    for (const [k, v] of hits) if (!v.some((t) => now - t < 3600_000)) hits.delete(k);
  }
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
