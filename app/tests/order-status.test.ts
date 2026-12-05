import { describe, expect, it } from "vitest";
import { CUSTOMER_LABEL, customerStatus, parseStartPayload, startPayload, statusMessage, statusText } from "@/lib/order-status";
import { stockWords } from "@/lib/stock";

const info = { id: "W2345", pointName: "Руставели", hours: "Ежедневно 9:00–20:00", delivery: false, url: "https://shinteka.ru/zakaz/W2345/abc/", phone: "+7 (981) 173-66-25" };

describe("статусы для покупателя (владелец 05.12)", () => {
  it("админка сайта → покупатель", () => {
    expect(customerStatus("new")).toBe("accepted");
    expect(customerStatus("sent_to_ts")).toBe("accepted");
    expect(customerStatus("confirmed")).toBe("processing");
    expect(customerStatus("at_point")).toBe("ready");
    expect(customerStatus("issued")).toBe("done");
    expect(customerStatus("cancelled")).toBe("cancelled");
  });
  it("Tires Sync важнее админки; «в пути» покупателю не показываем", () => {
    expect(customerStatus("new", "placed")).toBe("processing");
    expect(customerStatus("new", "in_transit")).toBe("processing");
    expect(customerStatus("new", "ready")).toBe("ready");
    expect(Object.values(CUSTOMER_LABEL)).not.toContain("В пути");
    expect(CUSTOMER_LABEL.processing).toBe("Заказ обрабатывается");
  });
  it("тексты: 1–2 дня и бесплатная доставка до точки; без имени и телефона клиента", () => {
    expect(statusText("processing", info)).toMatch(/1–2 дня.*бесплатно привезём/);
    expect(statusMessage("ready", info, true)).toBe("Шинтека: заказ W2345 готов к выдаче: Руставели, ежедневно 9:00–20:00. Оплата при получении.");
    expect(statusMessage("accepted", info, true)).toContain(info.url);
  });
  it("ключ подписки в ботах", () => {
    const p = startPayload("W2345ABCDE", "0123456789abcdef");
    expect(p.length).toBeLessThanOrEqual(64);
    expect(parseStartPayload(`/start ${p}`)).toEqual({ id: "W2345ABCDE", token: "0123456789abcdef" });
    expect(parseStartPayload("/start")).toBeNull();
    expect(parseStartPayload("/start zW1_<script>")).toBeNull();
  });
});

describe("остаток словами (владелец 05.12)", () => {
  it("пороги", () => {
    expect(stockWords(1)).toBeNull();
    expect(stockWords(2)).toBe("мало");
    expect(stockWords(12)).toBe("мало");
    expect(stockWords(13)).toBe("более 12 шт");
    expect(stockWords(24)).toBe("более 12 шт");
    expect(stockWords(25)).toBe("более 24 шт");
    expect(stockWords(48)).toBe("более 24 шт");
    expect(stockWords(49)).toBe("много");
  });
});
