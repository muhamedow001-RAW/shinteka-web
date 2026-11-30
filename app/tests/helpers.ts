import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { vi } from "vitest";

/**
 * lib/store.ts вычисляет папку данных при импорте: path.join(process.cwd(), "data").
 * Поэтому: подменяем cwd на временную папку, сбрасываем кэш модулей и импортируем заново.
 */
export async function freshStore() {
  const dir = mkdtempSync(path.join(tmpdir(), "shinteka-store-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.resetModules();
  const store = await import("@/lib/store");
  return { dir, dataDir: path.join(dir, "data"), store, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

/** День в формате YYYY-MM-DD по Москве, со сдвигом offset дней (как bookingDays в store.ts) */
export function mskDay(offset = 0) {
  return new Date(Date.now() + 3 * 3600e3 + offset * 864e5).toISOString().slice(0, 10);
}

export function form(data: Record<string, string | undefined>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(data)) if (v !== undefined) fd.set(k, v);
  return fd;
}
