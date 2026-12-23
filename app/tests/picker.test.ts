import { describe, expect, it } from "vitest";
import { DIAMS, PROFILES, WIDTHS } from "@/components/SizePicker";

describe("подбор по размеру", () => {
  it("знает широкие и редкие размеры из каталога", () => {
    for (const w of [155, 205, 285, 295, 315, 325]) expect(WIDTHS).toContain(w);
    for (const p of [30, 35, 55, 80, 85]) expect(PROFILES).toContain(p);
    for (const d of [13, 16, 22, 23]) expect(DIAMS).toContain(d);
  });
});
