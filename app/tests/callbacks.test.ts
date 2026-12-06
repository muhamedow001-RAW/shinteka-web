import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { form, freshStore } from "./helpers";
import { isNight, mskHour } from "@/lib/callbacks";

const hdrs = vi.hoisted(() => ({ ip: "1.1.1.1" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": hdrs.ip }) }));

describe("ночное окно звонков (22:00–9:00 по Москве)", () => {
  const at = (utc: string) => new Date(`2026-12-07T${utc}:00Z`);
  it("час по Москве = UTC+3", () => {
    expect(mskHour(at("18:59"))).toBe(21);
    expect(mskHour(at("21:30"))).toBe(0);
  });
  it.each([
    ["18:59", false], // 21:59 МСК
    ["19:00", true], //  22:00
    ["23:00", true], //  02:00
    ["05:59", true], //  08:59
    ["06:00", false], // 09:00
    ["12:00", false], // 15:00
  ])("%s UTC → ночь: %s", (utc, night) => expect(isNight(at(utc))).toBe(night));
});

describe("createCallback", () => {
  let ctx: Awaited<ReturnType<typeof freshStore>>;
  let act: typeof import("@/app/callback-actions");
  let ip = 0;
  const empty = { ok: false, message: "" };
  beforeEach(async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.CATALOG_SOURCE;
    vi.useFakeTimers({ toFake: ["Date"] });
    hdrs.ip = `10.9.0.${++ip}`;
    ctx = await freshStore();
    act = await import("@/app/callback-actions");
  });
  afterEach(() => { vi.useRealTimers(); ctx.cleanup(); });

  it("днём: сохраняет заявку, «как можно скорее» по умолчанию", async () => {
    vi.setSystemTime(new Date("2026-12-07T09:00:00Z")); // 12:00 МСК
    const r = await act.createCallback(empty, form({ phone: "8 921 123-45-67", name: "Иван", comment: "Подойдёт ли 205/55 R16?", consent: "on", page: "/shiny/", website: "" }));
    expect(r.ok).toBe(true);
    expect(r.message).toMatch(/9:00 до 20:00/);
    const [c] = await ctx.store.getCallbacks();
    expect(c).toMatchObject({ phone: "+79211234567", name: "Иван", when: "asap", status: "new", page: "/shiny/" });
    expect(c.night).toBeUndefined();
    expect(c.id).toMatch(/^C/);
  });

  it("ночью: отметка «ночью» и «утром»", async () => {
    vi.setSystemTime(new Date("2026-12-07T20:30:00Z")); // 23:30 МСК
    const r = await act.createCallback(empty, form({ phone: "+79211234567", consent: "on" }));
    expect(r.message).toMatch(/утром/);
    const [c] = await ctx.store.getCallbacks();
    expect(c).toMatchObject({ night: true, when: "morning" });
  });

  it("имя и вопрос необязательны, телефон и согласие — обязательны", async () => {
    vi.setSystemTime(new Date("2026-12-07T09:00:00Z"));
    const r = await act.createCallback(empty, form({ phone: "123", website: "" }));
    expect(r.ok).toBe(false);
    expect(r.errors).toMatchObject({ phone: expect.any(String), consent: expect.any(String) });
    expect(await ctx.store.getCallbacks()).toHaveLength(0);
  });

  it("ловушка для ботов: ответ «принято», но ничего не сохраняем", async () => {
    vi.setSystemTime(new Date("2026-12-07T09:00:00Z"));
    const r = await act.createCallback(empty, form({ phone: "+79211234567", consent: "on", website: "spam.example" }));
    expect(r.ok).toBe(true);
    expect(await ctx.store.getCallbacks()).toHaveLength(0);
  });
});
