import { describe, expect, it } from "vitest";
import { NEXT_ORDER_STEP, attention, countBy, lastNotice, orderMatches, revenue } from "@/lib/admin-stats";
import type { Order } from "@/lib/types";
import type { CallbackRequest } from "@/lib/callbacks";

const NOW = Date.parse("2026-12-07T12:00:00Z");
const h = (n: number) => new Date(NOW - n * 3600e3).toISOString();
const order = (id: string, over: Partial<Order> = {}): Order =>
  ({ id, lines: [], pointId: "yunona", withMounting: false, mountingPrice: 0, total: 10000, name: "Иван", phone: "+79211234567", createdAt: h(1), status: "new", ...over }) as Order;

describe("сводка админки", () => {
  it("выручка за N дней без отменённых", () => {
    const list = [order("a"), order("b", { total: 5000, createdAt: h(24 * 3) }), order("c", { status: "cancelled" }), order("d", { createdAt: h(24 * 40) })];
    expect(revenue(list, 7, NOW)).toEqual({ count: 2, sum: 15000 });
    expect(revenue(list, 60, NOW)).toEqual({ count: 3, sum: 25000 });
  });

  it("требует внимания: новые заказы (срочно > 2 ч), на точке без звонка, звонки, партнёры", () => {
    const calls = [{ id: "c1", phone: "+7900", when: "asap", createdAt: h(0.5), status: "new", night: true } as CallbackRequest];
    const list = attention([order("old", { createdAt: h(5) }), order("fresh"), order("pt", { status: "at_point" }), order("told", { status: "at_point", notices: [{ ch: "call", s: "ready", ok: true, at: h(0) }] })], calls, [], NOW);
    expect(list.map((x) => [x.kind, !!x.urgent])).toEqual([["order", true], ["order", false], ["ready", false], ["call", false]]);
    expect(list[3].text).toContain("оставлена ночью");
    expect(list[0].href).toBe("/admin/zakazy/?status=new#order-old");
  });

  it("поиск заказа: номер, имя, цифры телефона", () => {
    const o = order("WAB12", { name: "Пётр Сидоров", phone: "+7 (921) 555-44-33" });
    expect(orderMatches(o, "wab")).toBe(true);
    expect(orderMatches(o, "сидор")).toBe(true);
    expect(orderMatches(o, "5544")).toBe(true);
    expect(orderMatches(o, "8 921 555")).toBe(true);
    expect(orderMatches(o, "777")).toBe(false);
  });

  it("следующий шаг заказа и счётчики по статусам", () => {
    expect(NEXT_ORDER_STEP.confirmed?.to).toBe("at_point");
    expect(NEXT_ORDER_STEP.issued).toBeUndefined();
    expect(countBy([order("a"), order("b"), order("c", { status: "issued" })])).toEqual({ new: 2, issued: 1 });
  });

  it("последнее уведомление по каналу", () => {
    const list = [order("a", { notices: [{ ch: "sms", s: "accepted", ok: true, at: h(5) }] }), order("b", { notices: [{ ch: "sms", s: "ready", ok: false, at: h(1) }] })];
    expect(lastNotice(list, "sms")).toEqual({ at: h(1), ok: false });
    expect(lastNotice(list, "tg")).toBeNull();
  });
});
