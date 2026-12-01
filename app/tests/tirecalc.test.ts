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
