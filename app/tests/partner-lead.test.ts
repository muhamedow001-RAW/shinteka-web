import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { form, freshStore } from "./helpers";

const hdrs = vi.hoisted(() => ({ ip: "1.1.1.1" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": hdrs.ip }) }));

describe("createPartnerLead (бриф 07.12: форматы, точка и адрес)", () => {
  let ctx: Awaited<ReturnType<typeof freshStore>>;
  let act: typeof import("@/app/(site)/partneram/actions");
  let ip = 0;
  const empty = { ok: false, message: "" };
  beforeEach(async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TS_API_URL;
    hdrs.ip = `10.8.0.${++ip}`;
    ctx = await freshStore();
    act = await import("@/app/(site)/partneram/actions");
  });
  afterEach(() => ctx.cleanup());

  const fd = (formats: string[], over: Record<string, string> = {}) => {
    const f = form({ name: "Иван", phone: "+7 921 123-45-67", address: "Шиномонтаж, СПб, ул. Тестовая, 1", consent: "on", website: "", ...over });
    for (const x of formats) f.append("format", x);
    return f;
  };

  it("несколько форматов сохраняются, неизвестные отбрасываются", async () => {
    const r = await act.createPartnerLead(empty, fd(["sell", "pickup", "hack", "sell"]));
    expect(r.ok).toBe(true);
    const [l] = await ctx.store.getLeads();
    expect(l).toMatchObject({ formats: ["sell", "pickup"], address: "Шиномонтаж, СПб, ул. Тестовая, 1", phone: "+79211234567", status: "new" });
  });

  it("без формата и адреса — ошибки, ничего не сохраняем", async () => {
    const r = await act.createPartnerLead(empty, fd([], { address: "" }));
    expect(r.ok).toBe(false);
    expect(r.errors).toMatchObject({ format: expect.any(String), address: expect.any(String) });
    expect(await ctx.store.getLeads()).toHaveLength(0);
  });
});
