import { describe, expect, it } from "vitest";
import { normalizeTerms } from "@/lib/partners";

describe("условия партнёра", () => {
  it("скидка 0–30%, доставка на точку или адрес, заметка без управляющих символов", () => {
    expect(normalizeTerms({ discount: "12,5", delivery: "address", note: "регулярно\u0007 2 комплекта" })).toEqual({ discount: 12.5, delivery: "address", note: "регулярно  2 комплекта" });
    expect(normalizeTerms({ discount: "17", delivery: "что-то" })?.delivery).toBe("point");
    expect(normalizeTerms({ discount: "31" })).toBeNull();
    expect(normalizeTerms({ discount: "-1" })).toBeNull();
    expect(normalizeTerms({ discount: "много" })).toBeNull();
  });
});
