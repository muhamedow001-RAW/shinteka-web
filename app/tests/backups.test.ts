import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { freshStore } from "./helpers";
import { diffCount } from "@/app/admin/_shell/Versions";

describe("бэкапы настроек перед сохранением", () => {
  let ctx: Awaited<ReturnType<typeof freshStore>>;
  beforeEach(async () => {
    ctx = await freshStore();
  });
  afterEach(() => ctx.cleanup());
  const dir = () => path.join(ctx.dataDir, "backups", "prices");

  it("первое сохранение файла (сида) — версия сида; без изменений — новой версии нет", async () => {
    const p = await ctx.store.getPrices(); // создаёт файл сидом
    await ctx.store.savePrices({ ...p, mtPct: 77 });
    expect(await ctx.store.listBackups("prices.json")).toHaveLength(1);
    await ctx.store.savePrices({ ...p, mtPct: 77 });
    expect(await ctx.store.listBackups("prices.json")).toHaveLength(1);
  });

  it("хранится не больше 10 версий, новые сверху", async () => {
    const p = await ctx.store.getPrices();
    for (let i = 1; i <= 13; i++) await ctx.store.savePrices({ ...p, mtPct: i });
    const list = await ctx.store.listBackups("prices.json");
    expect(list).toHaveLength(ctx.store.BACKUP_KEEP);
    expect(readdirSync(dir())).toHaveLength(10);
    expect(list[0].id > list[9].id).toBe(true);
    expect(Date.parse(list[0].at)).not.toBeNaN();
  });

  it("откат возвращает версию, а текущая уходит в версии — откат можно отменить", async () => {
    const p = await ctx.store.getPrices();
    await ctx.store.savePrices({ ...p, mtPct: 10 });
    await ctx.store.savePrices({ ...p, mtPct: 20 });
    const [prev] = await ctx.store.listBackups("prices.json"); // версия с 10
    expect(await ctx.store.restoreBackup("prices.json", prev.id)).toBe(true);
    expect((await ctx.store.getPrices()).mtPct).toBe(10);
    const [latest] = await ctx.store.listBackups("prices.json");
    expect((await ctx.store.readBackup<{ mtPct: number }>("prices.json", latest.id))?.mtPct).toBe(20);
  });

  it("чужие имена и пути не читаются; заказы не бэкапятся", async () => {
    expect(await ctx.store.readBackup("prices.json", "../../.env")).toBeNull();
    expect(await ctx.store.restoreBackup("prices.json", "20990101T000000000Z")).toBe(false);
    expect(ctx.store.isBackupFile("orders.json")).toBe(false);
    await ctx.store.saveOrders([]);
    await ctx.store.saveOrders([]);
    expect(existsSync(path.join(ctx.dataDir, "backups", "orders"))).toBe(false);
  });
});

describe("diffCount — сколько значений вернёт откат", () => {
  it("считает листья", () => {
    expect(diffCount({ a: 1, b: [1, 2] }, { a: 1, b: [1, 3] })).toBe(1);
    expect(diffCount({ a: 1 }, { a: 2, c: 3 })).toBe(2);
    expect(diffCount([1, 2], [1, 2])).toBe(0);
  });
});
