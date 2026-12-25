import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { makeToken, revokeToken, verifyToken } from "@/lib/auth";

describe("выход из админки", () => {
  let dir = "";
  const prev = { d: process.env.SHINTEKA_DATA_DIR, s: process.env.ADMIN_SECRET };
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "shk-"));
    process.env.SHINTEKA_DATA_DIR = dir;
    process.env.ADMIN_SECRET = "x".repeat(40);
  });
  afterEach(() => {
    process.env.SHINTEKA_DATA_DIR = prev.d;
    process.env.ADMIN_SECRET = prev.s;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("после выхода та же кука не действует, другая сессия остаётся", () => {
    const now = Date.now();
    const a = makeToken(now)!;
    const b = makeToken(now + 5)!;
    revokeToken(a);
    expect(verifyToken(a)).toBe(false);
    expect(verifyToken(b)).toBe(true);
  });

  it("поддельную куку в список не пишет, просроченные записи убирает", () => {
    const f = path.join(dir, "admin-revoked.json");
    revokeToken("admin.9999999999999.0.podpis");
    expect(fs.existsSync(f)).toBe(false);
    const now = Date.now();
    revokeToken(makeToken(now)!);
    revokeToken(makeToken(now + 13 * 3600e3)!, now + 13 * 3600e3);
    expect(Object.keys(JSON.parse(fs.readFileSync(f, "utf8")))).toHaveLength(1);
  });
});
