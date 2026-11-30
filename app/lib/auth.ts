import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// Вход в админку: пароль из env ADMIN_PASSWORD, сессия — подписанная HMAC кука (ADMIN_SECRET).
// Без env в production вход закрыт полностью.
export const ADMIN_COOKIE = "shk_admin";
const TTL_MS = 12 * 3600e3;

function secret(): string | null {
  const s = process.env.ADMIN_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV !== "production") return "dev-only-secret-do-not-use-in-production-0000";
  return null;
}

const sign = (payload: string, key: string) => createHmac("sha256", key).update(payload).digest("base64url");

export function makeToken(now = Date.now()): string | null {
  const key = secret();
  if (!key) return null;
  const payload = `admin.${now + TTL_MS}`;
  return `${payload}.${sign(payload, key)}`;
}

export function verifyToken(token: string | undefined, now = Date.now()): boolean {
  const key = secret();
  if (!key || !token) return false;
  const i = token.lastIndexOf(".");
  if (i < 0) return false;
  const payload = token.slice(0, i);
  const sig = Buffer.from(token.slice(i + 1));
  const good = Buffer.from(sign(payload, key));
  if (sig.length !== good.length || !timingSafeEqual(sig, good)) return false;
  const exp = Number(payload.split(".")[1]);
  return Number.isFinite(exp) && exp > now;
}

export function checkPassword(input: string): boolean {
  const pass = process.env.ADMIN_PASSWORD ?? (process.env.NODE_ENV !== "production" ? "dev-admin" : "");
  if (!pass) return false;
  const a = createHmac("sha256", "cmp").update(input).digest();
  const b = createHmac("sha256", "cmp").update(pass).digest();
  return timingSafeEqual(a, b);
}

export async function isAdmin(): Promise<boolean> {
  return verifyToken((await cookies()).get(ADMIN_COOKIE)?.value);
}

/** Вызывать в начале КАЖДОГО server action и страницы админки (proxy.ts — только первый рубеж). */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/vhod/");
}
