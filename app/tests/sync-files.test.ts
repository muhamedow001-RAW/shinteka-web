import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let dir = "";
beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "shinteka-files-")); vi.stubEnv("SHINTEKA_DATA_DIR", dir); vi.resetModules(); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); rmSync(dir, { recursive: true, force: true }); });

it("испорченная очередь не стирается молча: копия остаётся рядом", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { updateJson } = await import("@/lib/sync/files");
  writeFileSync(path.join(dir, "ts-outbox.json"), '[{"id":"важный заказ"}');
  await updateJson<unknown[]>("ts-outbox.json", [], (c) => [...c, 1]);
  const broken = readdirSync(dir).find((f) => f.startsWith("ts-outbox.json.broken-"));
  expect(readFileSync(path.join(dir, broken!), "utf8")).toContain("важный заказ");
  expect(JSON.parse(readFileSync(path.join(dir, "ts-outbox.json"), "utf8"))).toEqual([1]);
});
