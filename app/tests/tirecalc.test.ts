import { describe, expect, it } from "vitest";
import { compare, geometry, parseSize, verdictFor } from "@/lib/tirecalc";

describe("шинный калькулятор", () => {
  it("205/55 R16: наружный диаметр 631,9 мм, профиль 112,75 мм", () => {
    const g = geometry({ width: 205, profile: 55, diameter: 16 });
    expect(g.sidewall).toBeCloseTo(112.75, 2);
    expect(g.outer).toBeCloseTo(631.9, 1);
    expect(g.circumference).toBeCloseTo(1985.2, 0);
    expect(g.revsPerKm).toBeCloseTo(503.7, 0);
    expect(g.rimWidth).toEqual([5.5, 7]);
  });

  it("граничные проценты: 1,5% — оптимально, 3% — допустимо, больше — нет", () => {
    expect(verdictFor(0)).toBe("ok");
    expect(verdictFor(1.5)).toBe("ok");
    expect(verdictFor(-1.5)).toBe("ok");
    expect(verdictFor(1.51)).toBe("acceptable");
    expect(verdictFor(2)).toBe("acceptable");
    expect(verdictFor(-3)).toBe("acceptable");
    expect(verdictFor(3.01)).toBe("bad");
    expect(verdictFor(-3.5)).toBe("bad");
  });

  it("205/55 R16 → 215/55 R16: +1,7%, клиренс +5,5 мм, при 60 по спидометру реально ≈61", () => {
    const c = compare({ width: 205, profile: 55, diameter: 16 }, { width: 215, profile: 55, diameter: 16 });
    expect(c.diffPct).toBeCloseTo(1.74, 1);
    expect(c.verdict).toBe("acceptable");
    expect(c.clearance).toBeCloseTo(5.5, 1);
    expect(c.speeds[0].real).toBeCloseTo(61.04, 1);
  });

  it("205/55 R16 → 225/45 R17: в допуске; → 235/60 R18: не рекомендуется", () => {
    expect(compare({ width: 205, profile: 55, diameter: 16 }, { width: 225, profile: 45, diameter: 17 }).verdict).toBe("ok");
    expect(compare({ width: 205, profile: 55, diameter: 16 }, { width: 235, profile: 60, diameter: 18 }).verdict).toBe("bad");
  });

  it("parseSize принимает только значения из списков", () => {
    expect(parseSize("205-55-16")).toEqual({ width: 205, profile: 55, diameter: 16 });
    expect(parseSize("205-55-r16")).toEqual({ width: 205, profile: 55, diameter: 16 });
    for (const bad of ["", "205-55", "200-55-16", "205-57-16", "205-55-30", "<script>", undefined, null]) expect(parseSize(bad)).toBeNull();
  });
});

describe("калькулятор: ТЗ §7.2", async () => {
  const t = await import("@/lib/tirecalc");
  it("контрольные диаметры: 175/70 R13 → 575,2; 185/60 R14 → 577,6", () => {
    expect(t.geometry({ width: 175, profile: 70, diameter: 13 }).outer).toBeCloseTo(575.2, 1);
    expect(t.geometry({ width: 185, profile: 60, diameter: 14 }).outer).toBeCloseTo(577.6, 1);
  });
  it("американский формат 31×10.5 R15: Ø 787,4 мм, ширина 267 мм; из URL", () => {
    const s = t.parseSize("31x10.5-15")!;
    expect(s.us).toEqual({ od: 31, w: 10.5 });
    expect(t.geometry(s).outer).toBeCloseTo(787.4, 1);
    expect(s.width).toBe(267);
    expect(t.sizeName(s)).toBe("31×10,5 R15");
    expect(t.sizeParam(s)).toBe("31x10.5-15");
    expect(t.parseSize("31x10.3-15")).toBeNull();
    expect(t.parseSize("20x10.5-22")).toBeNull();
  });
  it("выступ шины над полкой: 175 на 5,5J → 17,7 мм; 185 на 6J → 16,3", () => {
    expect(t.bulge({ width: 175, profile: 70, diameter: 13 }, { j: 5.5, et: 40 })).toBeCloseTo(17.65, 2);
    expect(t.bulge({ width: 185, profile: 60, diameter: 14 }, { j: 6, et: 40 })).toBeCloseTo(16.3, 1);
  });
  it("5,5J ET40 → 6J ET40: +6,35 мм наружу и внутрь; больший ET уводит диск внутрь", () => {
    expect(t.rimShift({ j: 5.5, et: 40 }, { j: 6, et: 40 })).toEqual({ outward: 6.35, inward: 6.35 });
    const r = t.rimShift({ j: 6, et: 40 }, { j: 6, et: 45 });
    expect(r.outward).toBe(-5);
    expect(r.inward).toBe(5);
  });
  it("посадка: диск в диапазоне — ровная, уже — узкий, шире — широкий", () => {
    const s = { width: 205, profile: 55, diameter: 16 };
    expect(t.seat(s, { j: 6.5, et: 40 })).toBe("ok");
    expect(t.seat(s, { j: 5, et: 40 })).toBe("narrow");
    expect(t.seat(s, { j: 8, et: 40 })).toBe("wide");
  });
  it("сходство: одинаковые — 100, дальше 3% — меньше 40", () => {
    const a = { width: 205, profile: 55, diameter: 16 };
    expect(t.similarity(a, a)).toBe(100);
    expect(t.similarity(a, { width: 235, profile: 60, diameter: 18 })).toBeLessThan(40);
  });
  it("альтернативы: только в пределах 3%, по близости, без самого размера", () => {
    const base = { width: 205, profile: 55, diameter: 16 };
    const list = [
      { width: 205, profile: 55, diameter: 16, min: 1, models: 1 },
      { width: 225, profile: 45, diameter: 17, min: 1, models: 1 },
      { width: 215, profile: 60, diameter: 16, min: 1, models: 1 },
      { width: 195, profile: 65, diameter: 15, min: 1, models: 1 },
      { width: 235, profile: 55, diameter: 18, min: 1, models: 1 },
    ];
    const alt = t.alternatives(base, list);
    // 225/45 R17 → +0,38%, 195/65 R15 → +0,41%, 215/60 R16 и 235/55 R18 — дальше 3%
    expect(alt.map((x) => `${x.width}/${x.profile}R${x.diameter}`)).toEqual(["225/45R17", "195/65R15"]);
    for (const a of alt) expect(Math.abs(a.diffPct)).toBeLessThanOrEqual(3);
  });
});
