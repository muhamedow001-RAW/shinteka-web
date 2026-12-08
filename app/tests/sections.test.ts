import { describe, expect, it } from "vitest";
import { DEFAULT_SECTIONS, normalizeSections, periodFor, tilesFor } from "@/lib/sections";

const at = (iso: string) => new Date(iso);

describe("ряд разделов версии 2", () => {
  it("по расписанию: зимой первыми зимние, с марта — летние (смена по Москве)", () => {
    expect(tilesFor(DEFAULT_SECTIONS, at("2026-12-08T12:00:00+03:00"))[0].id).toBe("winter");
    expect(tilesFor(DEFAULT_SECTIONS, at("2027-03-01T00:30:00+03:00"))[0].id).toBe("summer"); // 28.02 21:30 UTC — уже март в Москве
    expect(tilesFor(DEFAULT_SECTIONS, at("2027-07-15T12:00:00+03:00"))[0].id).toBe("summer");
    expect(tilesFor(DEFAULT_SECTIONS, at("2027-09-01T12:00:00+03:00")).slice(0, 3).map((t) => t.id)).toEqual(["winter", "studded", "nonstudded"]);
    expect(periodFor(at("2027-04-10T12:00:00+03:00")).name).toMatch(/Весна/);
  });

  it("вручную — свой порядок; скрытые не показываются; «Распродажа» только со ссылкой", () => {
    const cfg = { ...DEFAULT_SECTIONS, mode: "manual" as const, order: ["brands", "summer"] as const, hidden: ["calc"] as const };
    const ids = tilesFor(normalizeSections(cfg).data, at("2026-12-08T12:00:00+03:00")).map((t) => t.id);
    expect(ids.slice(0, 2)).toEqual(["brands", "summer"]);
    expect(ids).not.toContain("calc");
    expect(ids).not.toContain("sale");
    const sale = tilesFor(normalizeSections({ ...cfg, saleOn: true, saleHref: "/shiny/zimnie/" }).data, new Date());
    expect(sale.find((t) => t.id === "sale")?.href).toBe("/shiny/zimnie/");
  });

  it("проверка настроек из админки: версия, чужие плитки, ссылка распродажи", () => {
    const r = normalizeSections({ version: "2", order: ["summer", "hack", "summer"], saleOn: "on", saleHref: "javascript:alert(1)" });
    expect(r.data.version).toBe(2);
    expect(r.data.order[0]).toBe("summer");
    expect(r.data.order.filter((x) => x === "summer")).toHaveLength(1);
    expect(r.data.order).toHaveLength(8); // недостающие дописаны в конец
    expect(r.error).toBeTruthy();
    expect(r.data.saleHref).toBe("");
    expect(normalizeSections({ saleOn: true }).error).toMatch(/куда она ведёт/);
    expect(normalizeSections(null).data).toEqual(DEFAULT_SECTIONS);
  });
});
