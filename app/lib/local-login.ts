import { createHmac } from "node:crypto";
import { safeEqualSecret } from "./tires-sync/signature";

/**
 * Вход в админку ярлыком «Шинтека — УПРАВЛЕНИЕ» на компьютере владельца (scripts/open-admin.ps1), без ввода пароля.
 * Ссылку подписывает скрипт ключом ADMIN_SECRET из .env.local — кто знает ключ, и так может выпустить сессию,
 * новых прав ссылка не даёт. Живёт минуту и срабатывает один раз.
 * На сервере в интернете (TRUST_PROXY=1, адрес не 127.0.0.1) вход ярлыком закрыт.
 */
export const LOCAL_LOGIN_TTL_S = 60;
const LOCAL_HOST = /^(127\.0\.0\.1|localhost)(:\d{1,5})?$/;

export const localLoginSig = (secret: string, exp: number, nonce: string) => createHmac("sha256", secret).update(`local-login.${exp}.${nonce}`).digest("hex");

export function checkLocalLogin(
  p: { host: string | null; exp: string; nonce: string; sig: string },
  env: { secret?: string; trustProxy?: string },
  used: Map<string, number>,
  nowS = Math.floor(Date.now() / 1000),
): boolean {
  if (env.trustProxy === "1" || !env.secret || env.secret.length < 32) return false;
  if (!p.host || !LOCAL_HOST.test(p.host)) return false;
  if (!/^\d{10}$/.test(p.exp) || !/^[a-f0-9]{32}$/.test(p.nonce) || !/^[a-f0-9]{64}$/.test(p.sig)) return false;
  const exp = Number(p.exp);
  if (exp < nowS || exp > nowS + LOCAL_LOGIN_TTL_S) return false;
  if (!safeEqualSecret(p.sig, localLoginSig(env.secret, exp, p.nonce))) return false;
  for (const [n, e] of used) if (e < nowS) used.delete(n);
  if (used.has(p.nonce)) return false;
  used.set(p.nonce, exp);
  return true;
}
