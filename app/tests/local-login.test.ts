import { describe, expect, it } from "vitest";
import { checkLocalLogin, localLoginSig } from "@/lib/local-login";

const secret = "s".repeat(40);
const now = 1_800_000_000;
const nonce = "a".repeat(32);
const link = (over: Partial<{ host: string; exp: string; nonce: string; sig: string }> = {}) => ({ host: "127.0.0.1:3000", exp: String(now + 50), nonce, sig: localLoginSig(secret, now + 50, nonce), ...over });
const ok = (p = link(), env: { secret?: string; trustProxy?: string } = { secret }, used = new Map<string, number>(), t = now) => checkLocalLogin(p, env, used, t);

describe("вход ярлыком на компьютере владельца", () => {
  it("верная ссылка пускает один раз", () => {
    const used = new Map<string, number>();
    expect(ok(link(), { secret }, used)).toBe(true);
    expect(ok(link(), { secret }, used)).toBe(false);
  });
  it("на сервере в интернете закрыт: TRUST_PROXY или чужой адрес", () => {
    expect(ok(link(), { secret, trustProxy: "1" })).toBe(false);
    for (const host of ["shinteka.ru", "127.0.0.1.evil.ru", "localhost.evil.ru:3000", "192.168.1.5:3000", ""]) expect(ok(link({ host }))).toBe(false);
  });
  it("просроченная, слишком далёкая, поддельная — нет", () => {
    expect(ok(link(), { secret }, new Map(), now + 51)).toBe(false);
    expect(ok(link({ exp: String(now + 3600), sig: localLoginSig(secret, now + 3600, nonce) }))).toBe(false);
    expect(ok(link({ sig: "0".repeat(64) }))).toBe(false);
    expect(ok(link({ exp: String(now + 40) }))).toBe(false);
    expect(ok(link(), { secret: "другой".repeat(10) })).toBe(false);
    expect(ok(link(), {})).toBe(false);
    expect(ok(link(), { secret: "short" })).toBe(false);
  });
});
