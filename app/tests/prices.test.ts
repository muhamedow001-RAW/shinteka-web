import { describe, expect, it } from "vitest";
import { SEED_PRICES as P, colIndex, mountForWheel, setFull, tireKind, totalsMismatch, wheelAssemble, wheelFull } from "@/lib/prices";

describe("прайс шиномонтажа", () => {
  it("диаметр → колонка прайса", () => {
    expect([13, 14, 15, 16, 20, 21, 22, 23, 24].map(colIndex)).toEqual([0, 0, 1, 2, 6, 7, 7, 8, 8]);
  });
  it("низкий профиль (≤40) и RunFlat — вторая таблица", () => {
    expect(tireKind({ profile: 55, runflat: false })).toBe("car");
    expect(tireKind({ profile: 40, runflat: false })).toBe("lp");
    expect(tireKind({ profile: 60, runflat: true })).toBe("lp");
  });
  it("полный шиномонтаж = «итого за колесо» из прайса владельца", () => {
    expect(wheelFull(P, "car", 16)).toBe(900);
    expect(setFull(P, "car", 16)).toBe(3600);
    expect(setFull(P, "lp", 21)).toBe(7000);
    expect(setFull(P, "car", 13)).toBe(2800);
  });
  it("сборка колеса = демонтаж + монтаж + балансировка", () => {
    expect(wheelAssemble(P, "car", 16)).toBe(200 + 200 + 200);
    expect(mountForWheel(P, "assemble", "lp", 18)).toBe(300 + 300 + 300);
  });
  it("строки, где итого не равно сумме операций, находятся (сверить с владельцем)", () => {
    expect(totalsMismatch(P)).toEqual(expect.arrayContaining([expect.stringContaining("R18"), expect.stringContaining("Кат. C")]));
  });
});
