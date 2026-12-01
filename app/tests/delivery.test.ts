import { describe, expect, it } from "vitest";
import { SEED_DELIVERY as D, inPoly, zoneAt } from "@/lib/delivery";

describe("зоны доставки", () => {
  it("точка в многоугольнике", () => {
    const sq: [number, number][] = [[0, 0], [0, 1], [1, 1], [1, 0]];
    expect(inPoly([0.5, 0.5], sq)).toBe(true);
    expect(inPoly([1.5, 0.5], sq)).toBe(false);
  });
  it("зоны вложены: центр — 1-я, город — 2-я, пригород — 3-я, далеко — нет", () => {
    expect(zoneAt(D, [59.935, 30.325])?.price).toBe(990); // Невский
    expect(zoneAt(D, [60.04, 30.37])?.price).toBe(1290); // север города
    expect(zoneAt(D, [59.946, 30.62])?.price).toBe(1490); // Янино
    expect(zoneAt(D, [59.57, 30.1])).toBeUndefined(); // далеко за пределами
  });
});
