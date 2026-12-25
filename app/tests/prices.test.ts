import { describe, expect, it } from "vitest";
import { SEED_PRICES as P, bigCarExtra, colIndex, extraPrice, mountForWheel, setFull, tireKind, totalsMismatch, wheelAssemble, wheelFull } from "@/lib/prices";

describe("прайс шиномонтажа", () => {
  it("доп. работа по названию: цена текстом, нет строки — undefined", () => {
    expect(extraPrice(P, "Установка жгута без снятия колеса")).toBe("400");
    expect(extraPrice(P, "Аргонная сварка")).toMatch(/^от 2\s000$/);
    expect(extraPrice(P, "Нет такой работы")).toBeUndefined();
  });
  it("диаметр → колонка прайса", () => {
    expect([13, 14, 15, 16, 20, 21, 22, 23, 24].map(colIndex)).toEqual([0, 0, 1, 2, 6, 7, 7, 8, 8]);
  });
  it("низкий профиль (≤40) и RunFlat — вторая таблица", () => {
    expect(tireKind({ profile: 55, runflat: false })).toBe("car");
    expect(tireKind({ profile: 40, runflat: false })).toBe("lp");
    expect(tireKind({ profile: 60, runflat: true })).toBe("lp");
  });
  it("большая машина — разница таблиц прайса: R15–R22 ровно 1000 ₽ за комплект, низкий профиль и C — 0", () => {
    const t = (diameter: number, over = {}) => ({ profile: 60, runflat: false, diameter, ...over });
    for (const d of [15, 16, 17, 18, 19, 20, 21, 22]) expect(bigCarExtra(P, "replace", t(d)) * 4).toBe(1000);
    expect(bigCarExtra(P, "replace", t(18, { profile: 40 }))).toBe(0);
    expect(bigCarExtra(P, "replace", t(16, { lightTruck: true }))).toBe(0);
  });
  it("полный шиномонтаж = «итого за колесо» из прайса владельца", () => {
    expect(wheelFull(P, "car", 16)).toBe(900);
    expect(setFull(P, "car", 16)).toBe(3600);
    expect(setFull(P, "lp", 21)).toBe(7000);
    expect(setFull(P, "car", 13)).toBe(2800);
  });
  it("лёгкогрузовые (C) — колонка «Кат. C» легковой таблицы, не по диаметру", () => {
    expect(tireKind({ profile: 40, runflat: false, lightTruck: true })).toBe("car");
    expect(wheelFull(P, "car", 16, true)).toBe(P.mount[0].total1[9]);
    expect(wheelFull(P, "car", 16, true)).not.toBe(wheelFull(P, "car", 16));
    expect(setFull(P, "car", 16, true)).toBe(P.mount[0].total1[9] * 4);
    const t = P.mount[0];
    expect(mountForWheel(P, "assemble", "car", 15, true)).toBe(["demount", "mount", "balance"].reduce((a, id) => a + t.rows.find((r) => r.id === id)!.cells[9], 0));
    // нет колонки «Кат. C» — по диаметру, а не 0
    const noC = { ...P, mount: P.mount.map((m) => ({ ...m, cols: m.cols.slice(0, 9) })) };
    expect(wheelFull(noC, "car", 16, true)).toBe(900);
  });
  it("сборка колеса = демонтаж + монтаж + балансировка", () => {
    expect(wheelAssemble(P, "car", 16)).toBe(200 + 200 + 200);
    expect(mountForWheel(P, "assemble", "lp", 18)).toBe(300 + 300 + 300);
  });
  it("строки, где итого не равно сумме операций, находятся (сверить с владельцем)", () => {
    expect(totalsMismatch(P)).toEqual(expect.arrayContaining([expect.stringContaining("R18"), expect.stringContaining("Кат. C")]));
  });
});
