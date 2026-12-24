import { mkdtempSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { beforeEach, expect, it, vi } from "vitest";

const health = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tires-sync/client", () => ({ ts: { health } }));

const OLD = "2026-12-21T05:41:45+00:00";
const DAY = Date.parse("2026-12-25T09:00:00Z"), NIGHT = Date.parse("2026-12-24T23:00:00Z"); // 12:00 и 02:00 МСК
let dir = "", f: typeof import("@/lib/sync/freshness");
const state = () => JSON.parse(readFileSync(path.join(dir, "ts-state.json"), "utf8"));
beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "fresh-"));
  vi.stubEnv("SHINTEKA_DATA_DIR", dir);
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "t");
  vi.stubEnv("TELEGRAM_CHAT_ID", "1");
  vi.resetModules();
  writeFileSync(path.join(dir, "ts-state.json"), JSON.stringify({ ordersRev: 7, ordersAt: null }));
  health.mockResolvedValue({ stockAt: OLD });
  f = await import("@/lib/sync/freshness");
});

it("остатки стоят — одно предупреждение, данные заказов целы", async () => {
  const send = vi.fn<(text: string) => Promise<boolean>>(async () => true);
  await f.checkStock(DAY, send);
  await f.checkStock(DAY + 900e3, send);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][0]).toContain("21 декабря");
  expect(state()).toMatchObject({ ordersRev: 7, stockAt: OLD, staleNotified: OLD });
});
it("ночью молчим, днём предупреждаем; не дошло — повторяем", async () => {
  const send = vi.fn<(text: string) => Promise<boolean>>(async () => false);
  await f.checkStock(NIGHT, send);
  expect(send).not.toHaveBeenCalled();
  expect(state().stockAt).toBe(OLD);
  await f.checkStock(DAY, send);
  await f.checkStock(DAY + 900e3, send);
  expect(send).toHaveBeenCalledTimes(2);
});
it("свежие остатки — без предупреждения", async () => {
  health.mockResolvedValue({ stockAt: new Date(DAY - 3600e3).toISOString() });
  const send = vi.fn<(text: string) => Promise<boolean>>(async () => true);
  await f.checkStock(DAY, send);
  expect(send).not.toHaveBeenCalled();
});
