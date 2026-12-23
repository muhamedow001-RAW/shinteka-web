import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => undefined }));

describe("пароль из админки и сессии", () => {
  let dir: string;
  let auth: typeof import("@/lib/auth");
  beforeEach(async () => {
    dir = mkdtempSync(path.join(tmpdir(), "shinteka-auth-"));
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    process.env.ADMIN_PASSWORD = "env-password-123";
    process.env.ADMIN_SECRET = "unit-test-secret-0123456789-abcdefghijkl";
    vi.resetModules();
    auth = await import("@/lib/auth");
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_SECRET;
    vi.restoreAllMocks();
  });

  it("до смены — пароль из окружения; после — только новый, хранится хеш, не сам пароль", () => {
    expect(auth.checkPassword("env-password-123")).toBe(true);
    auth.setAdminPassword("новый пароль шинтеки");
    expect(auth.checkPassword("новый пароль шинтеки")).toBe(true);
    expect(auth.checkPassword("env-password-123")).toBe(false);
    const raw = readFileSync(path.join(dir, "data", "admin-auth.json"), "utf8");
    expect(raw).not.toContain("новый пароль");
    expect(raw).toMatch(/"hash": "scrypt\$[0-9a-f]{32}\$[0-9a-f]{64}"/);
  });

  it("смена пароля закрывает старые сессии, новая сессия действует", () => {
    const old = auth.makeToken()!;
    expect(auth.verifyToken(old)).toBe(true);
    auth.setAdminPassword("ещё один пароль");
    expect(auth.verifyToken(old)).toBe(false);
    expect(auth.verifyToken(auth.makeToken()!)).toBe(true);
  });

  it("файл пароля испорчен — вход закрыт, старый пароль из окружения не возвращается", () => {
    auth.setAdminPassword("новый пароль шинтеки");
    const session = auth.makeToken()!;
    for (const bad of ["", "{", "{}", "null"]) {
      writeFileSync(path.join(dir, "data", "admin-auth.json"), bad);
      expect(auth.checkPassword("env-password-123")).toBe(false);
      expect(auth.checkPassword("")).toBe(false);
      expect(auth.verifyToken(session)).toBe(false);
      expect(auth.makeToken()).toBeNull();
    }
  });

  it("требования к паролю", () => {
    expect(auth.passwordProblem("короткий")).toBeTruthy();
    expect(auth.passwordProblem("1234567890123")).toContain("цифры");
    expect(auth.passwordProblem("три случайных слова")).toBe("");
  });
});
