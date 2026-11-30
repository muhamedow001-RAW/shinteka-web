// Подпись вебхуков: X-TS-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, `${t}.${rawBody}`)>, окно ±300 с.
// Чистые функции (node:crypto), без "server-only" — для тестов. Секрет передаётся аргументом.
import { createHmac, timingSafeEqual } from "node:crypto";
import { SIGNATURE } from "./contract";

export function signBody(secret: string, rawBody: string, t = Math.floor(Date.now() / 1000)): string {
  const v1 = createHmac("sha256", secret).update(`${t}.${rawBody}`, "utf8").digest("hex");
  return `t=${t},v1=${v1}`;
}

export type SignatureCheck = { ok: true; t: number } | { ok: false; reason: "missing" | "malformed" | "expired" | "mismatch" };

/** Проверка подписи. Допускаем несколько v1 (ротация секрета на стороне TS). */
export function verifySignature(
  secrets: string[],
  header: string | null,
  rawBody: string,
  nowS = Math.floor(Date.now() / 1000),
  toleranceS: number = SIGNATURE.toleranceSeconds,
): SignatureCheck {
  if (!header) return { ok: false, reason: "missing" };
  if (header.length > 1000) return { ok: false, reason: "malformed" };
  let t = NaN;
  const sigs: string[] = [];
  for (const part of header.split(",")) {
    const [k, v] = part.trim().split("=", 2);
    if (k === "t" && /^\d{1,12}$/.test(v ?? "")) t = Number(v);
    else if (k === "v1" && /^[0-9a-f]{64}$/i.test(v ?? "")) sigs.push(v.toLowerCase());
  }
  if (!Number.isFinite(t) || sigs.length === 0) return { ok: false, reason: "malformed" };
  if (Math.abs(nowS - t) > toleranceS) return { ok: false, reason: "expired" };
  for (const secret of secrets) {
    if (!secret) continue;
    const want = createHmac("sha256", secret).update(`${t}.${rawBody}`, "utf8").digest();
    for (const s of sigs) {
      const got = Buffer.from(s, "hex");
      if (got.length === want.length && timingSafeEqual(got, want)) return { ok: true, t };
    }
  }
  return { ok: false, reason: "mismatch" };
}

/** Сравнение секретов постоянного времени (через sha256 — длины выравниваются). */
export function safeEqualSecret(a: string, b: string): boolean {
  if (!a || !b) return false;
  const ha = createHmac("sha256", "cmp").update(a).digest();
  const hb = createHmac("sha256", "cmp").update(b).digest();
  return timingSafeEqual(ha, hb);
}
