import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import fs from "fs";
import path from "path";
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

// ---------- Пароль, заданный в админке («Доступы») ----------
// Хеш scrypt в data/admin-auth.json важнее ADMIN_PASSWORD из окружения. ver растёт при каждой смене —
// входит в подпись сессии, поэтому смена пароля выкидывает все остальные открытые сессии.
// Роли: пока один вход — владелец (owner). Менеджеры с правами — следующий шаг (поле role зарезервировано).
export type AdminRole = "owner";
interface AdminAuth {
  hash: string; // scrypt$<соль hex>$<хеш hex>
  ver: number;
  changedAt: string;
  role?: AdminRole;
}
const authFile = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data", "admin-auth.json");

/** Файл есть, но прочитать нельзя: вход закрыт. Иначе порча файла вернула бы старый пароль из окружения. */
const LOCKED: AdminAuth = { hash: "", ver: -1, changedAt: "" };

export function readAdminAuth(): AdminAuth | null {
  let raw: string;
  try {
    raw = fs.readFileSync(authFile(), "utf8");
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "ENOENT" ? null : LOCKED;
  }
  try {
    const a = JSON.parse(raw) as AdminAuth;
    return typeof a.hash === "string" && Number.isInteger(a.ver) ? a : LOCKED;
  } catch {
    return LOCKED;
  }
}
const authVer = () => readAdminAuth()?.ver ?? 0;

const hashPassword = (pw: string, salt = randomBytes(16)) => `scrypt$${salt.toString("hex")}$${scryptSync(pw, salt, 32).toString("hex")}`;
function checkHash(pw: string, stored: string): boolean {
  const [alg, salt, hex] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hex) return false;
  const got = scryptSync(pw, Buffer.from(salt, "hex"), 32);
  const want = Buffer.from(hex, "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Требования к новому паролю. Пустая строка — подходит. */
export function passwordProblem(pw: string): string {
  if (pw.length < 10) return "Не короче 10 символов";
  if (pw.length > 200) return "Слишком длинный";
  if (/^\d+$/.test(pw)) return "Не только цифры — добавьте буквы";
  return "";
}

/** Записать новый пароль (хеш) и поднять версию — остальные сессии станут недействительны */
export function setAdminPassword(pw: string, now = new Date()): number {
  const ver = authVer() + 1;
  const data: AdminAuth = { hash: hashPassword(pw), ver, changedAt: now.toISOString(), role: "owner" };
  fs.mkdirSync(path.dirname(authFile()), { recursive: true });
  const tmp = `${authFile()}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmp, authFile());
  return ver;
}

// ---------- Вышедшие сессии ----------
// Кука подписана и сама по себе действует 12 часов; после «Выйти» её подпись попадает сюда и больше не принимается.
const revokedFile = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data", "admin-revoked.json");
function readRevoked(): Record<string, number> {
  try {
    const r = JSON.parse(fs.readFileSync(revokedFile(), "utf8")) as unknown;
    return r && typeof r === "object" ? (r as Record<string, number>) : {};
  } catch {
    return {};
  }
}
export function revokeToken(token: string | undefined, now = Date.now()): void {
  if (!token || !verifyToken(token, now)) return; // чужое и просроченное не записываем — файл не раздуть
  const [, exp] = token.split(".");
  const all = Object.fromEntries(Object.entries(readRevoked()).filter(([, e]) => e > now));
  all[token.slice(token.lastIndexOf(".") + 1)] = Number(exp);
  fs.mkdirSync(path.dirname(revokedFile()), { recursive: true });
  const tmp = `${revokedFile()}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(all), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmp, revokedFile());
}

export function makeToken(now = Date.now()): string | null {
  const key = secret();
  if (!key || authVer() < 0) return null;
  const payload = `admin.${now + TTL_MS}.${authVer()}`;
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
  const [, expS, verS] = payload.split(".");
  const exp = Number(expS);
  // сессия выдана до последней смены пароля — недействительна
  const ver = authVer();
  if (ver < 0 || Number(verS ?? 0) !== ver) return false;
  return Number.isFinite(exp) && exp > now && !Object.hasOwn(readRevoked(), token.slice(i + 1));
}

export function checkPassword(input: string): boolean {
  if (input.length > 200) return false; // длиннее пароля не бывает — не тратим процессор на хеш
  const saved = readAdminAuth();
  if (saved) return checkHash(input, saved.hash);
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
