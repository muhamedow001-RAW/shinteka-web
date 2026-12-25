import { describe, expect, it } from "vitest";
import { modelRows, setWithMount, sizeRows } from "@/lib/landing-prices";
import { SEED_PRICES as P } from "@/lib/prices";
import type { Tire } from "@/lib/types";

const tire = (p: Partial<Tire>): Tire => ({
  id: "1", slug: "s1", brand: "Ikon Tyres", brandSlug: "ikon", model: "Ikon Autograph Ice 9", width: 205, profile: 55, diameter: 16,
  loadIndex: "94", speedIndex: "T", season: "winter", studded: true, runflat: false, dotYear: 0, price: 9000,
  euGrip: "C", euNoise: 70, country: "", stock: [{ pointId: "supplier", qty: 8, readyDate: "" }], ...p,
});
const two = [{ pointId: "supplier", qty: 2, readyDate: "" }];

describe("цена комплекта с монтажом на страницах размера и диаметра", () => {
  it("итог — четыре шины плюс колонка прайса; нет четырёх штук — итога нет", () => {
    expect(setWithMount(P, tire({}))).toBe(4 * 9000 + 3600);
    expect(setWithMount(P, tire({ profile: 40, diameter: 18 }))).toBe(4 * 9000 + 5400);
    expect(setWithMount(P, tire({ lightTruck: true }))).toBe(4 * 9000 + 5000);
    expect(setWithMount(P, tire({ stock: two }))).toBeNull();
  });

  it("весной летние модели выше зимних, даже если дороже", () => {
    const items = [tire({ id: "1", price: 5000 }), tire({ id: "2", model: "Autograph Eco 3", season: "summer", studded: false, price: 9000 })];
    expect(modelRows(P, items, new Date("2027-03-15T09:00:00Z")).map((r) => r.note)).toEqual(["летняя", "с шипами"]);
    expect(modelRows(P, items, new Date("2026-12-15T09:00:00Z")).map((r) => r.note)).toEqual(["с шипами", "летняя"]);
  });

  it("размер: строка на модель, дешёвый комплект первым, неполный — в конце; RunFlat отдельно", () => {
    const rows = modelRows(P, [
      tire({ id: "1" }), tire({ id: "2", model: "Ikon Autograph Ice 9 SUV", price: 8500 }),
      tire({ id: "3", brand: "Pirelli", brandSlug: "pirelli", model: "W-Ice ZERO", price: 5000, stock: two }),
      tire({ id: "4", model: "Ikon Autograph Snow 3", studded: false, price: 7000 }),
      tire({ id: "5", runflat: true, price: 9900 }),
    ]);
    expect(rows.map((r) => [r.label, r.note, r.price, r.set])).toEqual([
      ["Ikon Tyres Autograph Snow 3", "липучка", 7000, 31600],
      ["Ikon Tyres Autograph Ice 9", "с шипами", 8500, 37600],
      ["Ikon Tyres Autograph Ice 9", "с шипами, RunFlat", 9900, 44200],
      ["Pirelli W-Ice ZERO", "с шипами", 5000, null],
    ]);
    expect(rows[0].href).toBe("/shiny/ikon/autograph-snow-3/");
    expect(rows[3].qty).toBe(2);
  });

  it("диаметр: строка на размер по ширине; в смешанном размере цена по легковым, только C — с буквой C", () => {
    const rows = sizeRows(P, [
      tire({ id: "1", width: 215, profile: 65, price: 9000 }), tire({ id: "2", width: 215, profile: 65, price: 6000, lightTruck: true }),
      tire({ id: "3", width: 185, profile: 75, price: 8000, lightTruck: true }), tire({ id: "4", price: 7000 }), tire({ id: "5", model: "Ikon Autograph Snow 3", price: 7100 }),
    ], { diameter: 16, season: "winter" });
    expect(rows.map((r) => [r.label, r.note, r.price, r.set])).toEqual([
      ["185/75 R16C", "1 модель", 8000, 37000],
      ["205/55 R16", "2 модели", 7000, 31600],
      ["215/65 R16", "1 модель", 9000, 39600],
    ]);
  });

  it("диаметр: «от» за шину — самая дешёвая, даже если её только две, а комплект — где есть четыре", () => {
    const [r] = sizeRows(P, [tire({ id: "1", price: 9000 }), tire({ id: "2", price: 6000, stock: two })], { diameter: 16 });
    expect([r.price, r.set]).toEqual([6000, 39600]);
  });
});
