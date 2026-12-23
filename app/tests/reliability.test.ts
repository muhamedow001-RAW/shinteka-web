import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Order } from "@/lib/types";

const bg: Promise<unknown>[] = [];
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined }));
vi.mock("next/server", () => ({ after: (f: () => unknown) => void bg.push(Promise.resolve().then(f)) }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), requireAdmin: async () => undefined }));

let dir = "";
const json = (n: string) => JSON.parse(readFileSync(path.join(dir, n), "utf8"));
const put = (n: string, d: unknown) => { mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, n), JSON.stringify(d)); };
const order = (id: string, over: Partial<Order> = {}): Order => ({ id, lines: [{ tireId: "a", qty: 4, price: 5000 }], pointId: "yunona", withMounting: false, mountingPrice: 0, total: 20000, name: "Иван", phone: "+79210000000", createdAt: "2026-12-23T00:00:00Z", status: "new", token: "0011223344556677", history: [{ s: "accepted", at: "2026-12-23T00:00:00Z" }], ...over });

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "shinteka-rel-"));
  vi.stubEnv("SHINTEKA_DATA_DIR", dir);
  vi.stubEnv("CATALOG_SOURCE", "ts");
  vi.stubEnv("TS_API_URL", "https://ts.invalid");
  vi.stubEnv("TS_API_KEY", "k");
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "t");
  vi.stubEnv("TELEGRAM_CHAT_ID", "1");
  vi.stubEnv("SMS_RU_API_ID", "");
  vi.resetModules();
});
afterEach(async () => {
  await Promise.allSettled(bg.splice(0));
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  rmSync(dir, { recursive: true, force: true });
});

describe("одновременные записи из разных частей сервера", () => {
  it("две копии модуля (форма и фоновый обмен) не теряют заказы", async () => {
    const a = await import("@/lib/store");
    vi.resetModules();
    const b = await import("@/lib/store");
    expect(a.transaction).not.toBe(b.transaction); // действительно две копии
    const add = (s: typeof a, id: string) => s.transaction(async () => { const all = await s.getOrders(); await new Promise((r) => setTimeout(r, 1)); await s.saveOrders([...all, order(id)]); });
    await Promise.all(Array.from({ length: 10 }, (_, i) => [add(a, `A${i}`), add(b, `B${i}`)]).flat());
    expect(json("orders.json")).toHaveLength(20);
  });
  it("очередь в Tires Sync — тоже", async () => {
    const a = await import("@/lib/sync/files");
    vi.resetModules();
    const b = await import("@/lib/sync/files");
    await Promise.all(Array.from({ length: 10 }, (_, i) => [a, b].map((m, k) => m.updateJson<string[]>("ts-outbox.json", [], (l) => [...l, `${k}-${i}`]))).flat());
    expect(json("ts-outbox.json")).toHaveLength(20);
  });
  it("копия заказов — одна в сутки, со вчерашним содержимым", async () => {
    const s = await import("@/lib/store");
    await s.saveOrders([order("W1")]);
    await s.saveOrders([order("W1"), order("W2")]);
    await s.saveOrders([]);
    const copies = readdirSync(path.join(dir, "backups", "orders"));
    expect(copies).toHaveLength(1);
    expect(json(`backups/orders/${copies[0]}`)).toHaveLength(1);
  });
});

describe("статусы и отмена, когда заказ в Tires Sync", () => {
  const item = (over = {}) => ({ id: "o1", kind: "order.create", ref: "W1", idempotencyKey: "k", body: {}, status: "pending", attempts: 0, nextAt: 9e15, createdAt: "", updatedAt: "2026-12-23T00:00:00Z", ...over });
  const offline = () => vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("нет сети"); }));

  it("ещё не отправлен: отменяется у нас и из очереди уходит", async () => {
    offline();
    put("orders.json", [order("W1")]);
    put("ts-orders.json", { W1: { siteOrderId: "W1", link: "pending_ts", version: 0, updatedAt: "" } });
    put("ts-outbox.json", [item()]);
    const { setOrderStatus } = await import("@/app/admin/actions");
    expect((await setOrderStatus("W1", "cancelled")).ok).toBe(true);
    await Promise.allSettled(bg.splice(0));
    expect(json("orders.json")[0].status).toBe("cancelled");
    expect(json("orders.json")[0].history.at(-1).s).toBe("cancelled");
    expect(json("ts-outbox.json").filter((x: { kind: string }) => x.kind === "order.create")).toEqual([]);
  });

  it("уже в Tires Sync: отмена уходит туда, остальные статусы отсюда не меняются", async () => {
    offline();
    put("orders.json", [order("W1")]);
    put("ts-orders.json", { W1: { siteOrderId: "W1", link: "acked", tsId: 7, version: 1, status: "accepted", updatedAt: "" } });
    const { setOrderStatus } = await import("@/app/admin/actions");
    const r = await setOrderStatus("W1", "at_point");
    expect(r.ok).toBe(false);
    expect(r.message).toContain("Tires Sync");
    expect(await setOrderStatus("W1", "cancelled")).toMatchObject({ ok: false, pending: true });
    expect(json("orders.json")[0].status).toBe("new"); // клиенту не говорим «отменён», пока TS не подтвердил
    expect(json("ts-outbox.json")[0]).toMatchObject({ kind: "order.cancel", ref: "W1" });
  });

  it("обрыв связи при отправке: заказ мог дойти — просим TS отменить", async () => {
    offline();
    put("orders.json", [order("W1")]);
    put("ts-outbox.json", [item({ attempts: 1 })]);
    const { cancelFromAdmin } = await import("@/lib/sync/outbox");
    expect(await cancelFromAdmin("W1")).toBe("ts");
    expect(json("ts-outbox.json")).toHaveLength(2);
  });

  it("статус из Tires Sync виден и в админке сайта", async () => {
    offline();
    put("orders.json", [order("W1")]);
    put("ts-orders.json", { W1: { siteOrderId: "W1", link: "acked", tsId: 7, version: 2, status: "ready", updatedAt: "" } });
    const { refreshCustomerStatus } = await import("@/lib/order-notify");
    await refreshCustomerStatus("W1");
    expect(json("orders.json")[0].status).toBe("at_point");
  });

  it("Tires Sync отклонил заказ — владельцу приходит сообщение без данных клиента", async () => {
    const texts: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: URL | string, i: RequestInit) => {
      if (String(u).includes("api.telegram.org")) { texts.push(JSON.parse(String(i.body)).text); return new Response("{}"); }
      return new Response(JSON.stringify({ error: "price_changed", message: "x" }), { status: 409 });
    }));
    put("ts-outbox.json", [item({ nextAt: 0 })]);
    const { flushOutbox } = await import("@/lib/sync/outbox");
    expect((await flushOutbox()).failed).toBe(1);
    expect(texts).toHaveLength(1);
    expect(texts[0]).toContain("НЕ ПРИНЯЛ заказ W1");
    expect(texts[0]).toContain("цена изменилась");
  });

  it("пустой каталог от Tires Sync не обнуляет витрину", async () => {
    put("ts-catalog.json", { rev: 5, fullAt: "x", deltaAt: "x", items: { a: { id: "a" } } });
    vi.stubGlobal("fetch", vi.fn(async (u: URL | string) => new Response(JSON.stringify(String(u).includes("/points") ? [] : { rev: 6, items: [], nextCursor: null }))));
    const { fullSync } = await import("@/lib/sync/catalog");
    await expect(fullSync()).rejects.toThrow("пустой каталог");
    expect(Object.keys(json("ts-catalog.json").items)).toEqual(["a"]);
  });
});
