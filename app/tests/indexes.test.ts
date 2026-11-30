import { describe, expect, it } from "vitest";
import { loadKg, loadText, speedKmh, speedText } from "@/lib/indexes";

describe("индексы шин", () => {
  it("нагрузка по стандартной таблице, сдвоенный индекс — по первому числу", () => {
    expect(loadKg("94")).toBe(670);
    expect(loadKg("91")).toBe(615);
    expect(loadKg("107/105")).toBe(975);
    expect(loadKg("abc")).toBeNull();
    expect(loadKg("30")).toBeNull();
  });
  it("скорость", () => {
    expect(speedKmh("T")).toBe(190);
    expect(speedKmh("h")).toBe(210);
    expect(speedKmh("V")).toBe(240);
    expect(speedKmh("Z")).toBeNull();
  });
  it("текст для карточки; неизвестный индекс — без выдумки", () => {
    expect(loadText("94")).toBe("94 — до 670 кг на шину");
    expect(speedText("T")).toBe("T — до 190 км/ч");
    expect(loadText("30")).toBe("30");
    expect(speedText("Z")).toBe("Z");
  });
});
