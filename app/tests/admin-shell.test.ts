import { describe, expect, it } from "vitest";
import { matchEntry, type SearchEntry } from "@/app/admin/_shell/CommandPalette";
import { NAV_ITEMS, navFor } from "@/app/admin/_shell/nav";

const e = (kind: SearchEntry["kind"], text: string): SearchEntry => ({ kind, label: text, href: "/", text });

describe("поиск Ctrl+K", () => {
  it("слова с другим окончанием находятся по основе", () => {
    expect(matchEntry(e("section", "Доставка зоны тарифы доставка"), "зоны доставки")).toBe(true);
    expect(matchEntry(e("section", "Заказы заказ покупатель"), "заказов")).toBe(true);
    expect(matchEntry(e("section", "Доставка"), "точки")).toBe(false);
  });
  it("телефон — по цифрам в любом написании", () => {
    const o = e("order", "WABC123 Иван +79211234567");
    expect(matchEntry(o, "4567")).toBe(true);
    expect(matchEntry(o, "921 123-45")).toBe(true);
    expect(matchEntry(o, "8888")).toBe(false);
  });
  it("пустой запрос — только разделы", () => {
    expect(matchEntry(e("section", "Сводка"), "")).toBe(true);
    expect(matchEntry(e("order", "W1 Иван"), "")).toBe(false);
  });
});

describe("меню админки", () => {
  it("раздел по адресу: вложенные страницы, сводка только на /admin/", () => {
    expect(navFor("/admin/stati/kak-vybrat/")?.label).toBe("Статьи и SEO");
    expect(navFor("/admin/")?.label).toBe("Сводка");
    expect(navFor("/admin/ceny")?.label).toBe("Цены на услуги");
  });
  it("адреса уникальны и со слэшем на конце", () => {
    const hrefs = NAV_ITEMS.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs.every((h) => h.startsWith("/admin/") && h.endsWith("/"))).toBe(true);
  });
});
