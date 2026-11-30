import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Booking } from "@/lib/types";
import { freshStore } from "./helpers";

let ctx: Awaited<ReturnType<typeof freshStore>>;
beforeEach(async () => {
  ctx = await freshStore();
});
afterEach(() => ctx.cleanup());

const booking = (over: Partial<Booking>): Booking => ({
  id: "Z" + Math.random().toString(36).slice(2),
  pointId: "yunona",
  date: "2026-12-10",
  time: "10:00",
  name: "Тест",
  phone: "+79210000000",
  createdAt: new Date().toISOString(),
  status: "new",
  ...over,
});

describe("store: точки", () => {
  it("при первом чтении пишет сид в data/points.json", async () => {
    expect(existsSync(path.join(ctx.dataDir, "points.json"))).toBe(false);
    const pts = await ctx.store.getPoints();
    expect(pts.map((p) => p.id)).toEqual(["yunona", "rustaveli", "yanino"]);
    const disk = JSON.parse(readFileSync(path.join(ctx.dataDir, "points.json"), "utf8"));
    expect(disk).toEqual(pts);
  });

  it("getActivePoints скрывает неактивные, getPoint ищет по slug", async () => {
    const pts = await ctx.store.getPoints();
    await ctx.store.savePoints(pts.map((p) => (p.id === "yanino" ? { ...p, active: false } : p)));
    expect((await ctx.store.getActivePoints()).map((p) => p.id)).toEqual(["yunona", "rustaveli"]);
    expect((await ctx.store.getPoint("rustaveli"))?.name).toBe("Руставели");
    expect(await ctx.store.getPoint("nope")).toBeUndefined();
  });
});

describe("store: busySlots", () => {
  it("слот занят, когда записей ≥ постов точки", async () => {
    // yunona: 2 поста, yanino: 1 пост
    await ctx.store.saveBookings([
      booking({ pointId: "yunona", time: "10:00" }),
      booking({ pointId: "yunona", time: "11:00" }),
      booking({ pointId: "yunona", time: "11:00" }),
      booking({ pointId: "yanino", time: "10:00" }),
      booking({ pointId: "yunona", time: "12:00", date: "2026-12-11" }),
      booking({ pointId: "yunona", time: "13:00", status: "cancelled" }),
      booking({ pointId: "yunona", time: "13:00", status: "cancelled" }),
    ]);
    expect(await ctx.store.busySlots("yunona", "2026-12-10")).toEqual(["11:00"]);
    expect(await ctx.store.busySlots("yanino", "2026-12-10")).toEqual(["10:00"]);
    expect(await ctx.store.busySlots("rustaveli", "2026-12-10")).toEqual([]);
  });

  it("точка с 3 постами — занято только при 3 записях", async () => {
    const pts = await ctx.store.getPoints();
    await ctx.store.savePoints(pts.map((p) => (p.id === "rustaveli" ? { ...p, posts: 3 } : p)));
    const two = [booking({ pointId: "rustaveli" }), booking({ pointId: "rustaveli" })];
    await ctx.store.saveBookings(two);
    expect(await ctx.store.busySlots("rustaveli", "2026-12-10")).toEqual([]);
    await ctx.store.saveBookings([...two, booking({ pointId: "rustaveli" })]);
    expect(await ctx.store.busySlots("rustaveli", "2026-12-10")).toEqual(["10:00"]);
  });

  it("SLOT_TIMES — каждый час 9:00–20:00", () => {
    expect(ctx.store.SLOT_TIMES).toHaveLength(12);
    expect(ctx.store.SLOT_TIMES[0]).toBe("09:00");
    expect(ctx.store.SLOT_TIMES.at(-1)).toBe("20:00");
  });
});

describe("store: запись файлов", () => {
  it("параллельные save в разные файлы и в один файл: всё на диске, JSON валиден, .tmp не остаётся", async () => {
    const lists = Array.from({ length: 20 }, (_, i) => Array.from({ length: i + 1 }, () => booking({})));
    await Promise.all([
      ...lists.map((l) => ctx.store.saveBookings(l)),
      ctx.store.saveOrders([]),
      ctx.store.getPoints(),
    ]);
    const disk = JSON.parse(readFileSync(path.join(ctx.dataDir, "bookings.json"), "utf8"));
    // запись последовательная — побеждает последний вызов, файл не порван
    expect(disk).toHaveLength(20);
    expect(readdirSync(ctx.dataDir).sort()).toEqual(["bookings.json", "orders.json", "points.json"]);
  });

  it("два процесса (как воркеры next build) одновременно сидят пустую папку — без ENOENT/EPERM", async () => {
    // второй экземпляр модуля = своя очередь записи, как в отдельном процессе сборки
    vi.resetModules();
    const other = await import("@/lib/store");
    await Promise.all([...Array.from({ length: 8 }, () => ctx.store.getPoints()), ...Array.from({ length: 8 }, () => other.getPoints())]);
    expect(readdirSync(ctx.dataDir)).toEqual(["points.json"]);
    expect(JSON.parse(readFileSync(path.join(ctx.dataDir, "points.json"), "utf8")).length).toBeGreaterThan(0);
  });

  it("последовательные read→push→save не теряют записи", async () => {
    for (let i = 0; i < 10; i++) {
      const l = await ctx.store.getBookings();
      l.push(booking({ id: `B${i}` }));
      await ctx.store.saveBookings(l);
    }
    expect((await ctx.store.getBookings()).map((b) => b.id)).toEqual(Array.from({ length: 10 }, (_, i) => `B${i}`));
  });

  it("newId: префикс и формат", () => {
    const id = ctx.store.newId("W");
    expect(id).toMatch(/^W[0-9A-Z]+$/);
  });

  // БАГ: app/lib/store.ts:82 — newId = время в мс + случайное 0..1295. В одну миллисекунду
  // 200 id дают ~15 совпадений (парадокс дней рождения) → два заказа/записи с одним номером.
  it("newId уникален в пределах одной миллисекунды", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T10:00:00Z"));
    try {
      const ids = new Set(Array.from({ length: 200 }, () => ctx.store.newId("Z")));
      expect(ids.size).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it("bookingDays: n дней подряд от сегодня по Москве", () => {
    const { days, nowHour } = ctx.store.bookingDays(14);
    expect(days).toHaveLength(14);
    expect(new Date(days[1]).getTime() - new Date(days[0]).getTime()).toBe(864e5);
    expect(nowHour).toBeGreaterThanOrEqual(0);
    expect(nowHour).toBeLessThan(24);
  });
});
