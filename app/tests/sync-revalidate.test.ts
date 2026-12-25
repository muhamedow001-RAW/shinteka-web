import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  deltaSync: vi.fn(),
  fullSync: vi.fn(),
  syncOrders: vi.fn(async () => ({ rev: 0, applied: 0 })),
  flushOutbox: vi.fn(async () => ({})),
  journal: vi.fn(async () => {}),
  revalidate: vi.fn(async () => ({ ok: true, detail: "HTTP 200" })),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/sync/catalog", () => ({ deltaSync: m.deltaSync, fullSync: m.fullSync, syncOrders: m.syncOrders, errText: String }));
vi.mock("@/lib/sync/freshness", () => ({ trackSync: vi.fn(async () => {}), checkStock: vi.fn(async () => {}) }));
vi.mock("@/lib/sync/outbox", () => ({ flushOutbox: m.flushOutbox }));
vi.mock("@/lib/sync/events", () => ({ journal: m.journal }));
vi.mock("@/lib/sync/site-revalidate", async (orig) => ({ ...(await orig<object>()), requestSiteRevalidate: m.revalidate }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));

const res = (mode: "full" | "delta", changed: number, removed = 0) => ({ mode, rev: 1, changed, removed, total: 10 });

describe("фоновый обмен с TS → сброс кеша витрины", () => {
  let loop: typeof import("@/lib/sync/loop");
  beforeEach(async () => {
    for (const f of Object.values(m)) f.mockClear();
    loop = await import("@/lib/sync/loop");
  });

  it("дельта с изменениями → сброс", async () => {
    m.deltaSync.mockResolvedValueOnce(res("delta", 3));
    const out = await loop.syncTick({ lastFull: Date.now() });
    expect(m.revalidate).toHaveBeenCalledTimes(1);
    expect(out.revalidated).toBe(true);
  });

  it("только снятые позиции → тоже сброс", async () => {
    m.deltaSync.mockResolvedValueOnce(res("delta", 0, 2));
    await loop.syncTick({ lastFull: Date.now() });
    expect(m.revalidate).toHaveBeenCalledTimes(1);
  });

  it("без изменений → кеш не трогаем", async () => {
    m.deltaSync.mockResolvedValueOnce(res("delta", 0, 0));
    const out = await loop.syncTick({ lastFull: Date.now() });
    expect(m.revalidate).not.toHaveBeenCalled();
    expect(out.revalidated).toBe(false);
  });

  it("раз в сутки полная загрузка → сброс и отметка времени", async () => {
    m.fullSync.mockResolvedValueOnce(res("full", 800));
    const st = { lastFull: 0 };
    await loop.syncTick(st, 1e13);
    expect(m.fullSync).toHaveBeenCalled();
    expect(m.revalidate).toHaveBeenCalledTimes(1);
    expect(st.lastFull).toBe(1e13);
  });

  it("сбой сброса — в журнал, заказы и очередь всё равно идут", async () => {
    m.deltaSync.mockResolvedValueOnce(res("delta", 1));
    m.revalidate.mockResolvedValueOnce({ ok: false, detail: "ECONNREFUSED" });
    await loop.syncTick({ lastFull: Date.now() });
    expect(m.journal).toHaveBeenCalledWith(expect.objectContaining({ type: "revalidate", detail: "ECONNREFUSED" }));
    expect(m.syncOrders).toHaveBeenCalled();
    expect(m.flushOutbox).toHaveBeenCalled();
  });

  it("ошибка синка → без сброса, в журнал", async () => {
    m.deltaSync.mockRejectedValueOnce(new Error("TS 503"));
    await loop.syncTick({ lastFull: Date.now() });
    expect(m.revalidate).not.toHaveBeenCalled();
    expect(m.journal).toHaveBeenCalledWith(expect.objectContaining({ type: "syncLoop" }));
  });
});

describe("POST /api/revalidate/", () => {
  const call = async (token?: string) => {
    const { POST } = await import("@/app/api/revalidate/route");
    const headers = token === undefined ? undefined : { "x-revalidate-token": token };
    return POST(new Request("http://127.0.0.1:3000/api/revalidate/", { method: "POST", headers }));
  };
  beforeEach(() => m.revalidatePath.mockClear());

  it("без токена или с чужим — 401, кеш не трогаем", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("x".repeat(64))).status).toBe(401);
    expect(m.revalidatePath).not.toHaveBeenCalled();
  });

  it("с токеном процесса — сброс всего сайта", async () => {
    const { revalidateToken } = await import("@/lib/sync/site-revalidate");
    const r = await call(revalidateToken());
    expect(r.status).toBe(200);
    expect(m.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("REVALIDATE_SECRET важнее токена процесса", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "s".repeat(40));
    expect((await call("s".repeat(40))).status).toBe(200);
  });
});
