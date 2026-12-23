import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { catalog } from "@/lib/catalog";
import { keptLandings, landingKept, mergeLandings, otherSeason, rememberLandings, remembered } from "@/lib/landings-seen";
import type { Tire } from "@/lib/types";

const t = (id: string, season: Tire["season"], d = 16): Tire => ({ ...catalog()[0], id, season, width: 205, profile: 55, diameter: d });
const summer = ["1", "2", "3"].map((i) => t(i, "summer"));
const F = { season: "summer" as const, width: 205, profile: 55, diameter: 16 };

describe("память посадочных «сезон + размер»", () => {
  beforeEach(() => vi.stubEnv("SHINTEKA_DATA_DIR", mkdtempSync(path.join(tmpdir(), "land-"))));
  afterEach(() => vi.unstubAllEnvs());
  const today = () => new Date().toISOString().slice(0, 10);

  it("запоминает только полные страницы; шины ушли — страница остаётся", () => {
    const a = mergeLandings({}, [...summer, t("4", "winter")], "2027-04-01");
    expect(Object.keys(a).sort()).toEqual(["/shiny/letnie/205-55-r16/", "/shiny/letnie/r16/"]);
    expect(mergeLandings(a, [], "2027-11-01")).toEqual(a);
  });
  it("оставляет в поиске год, потом отпускает", () => {
    rememberLandings(summer, today());
    expect(landingKept(F)).toBe(true);
    expect(keptLandings()).toContain("/shiny/letnie/205-55-r16/");
    expect(landingKept({ ...F, season: "winter" })).toBe(false);
  });
  it("старая запись не держит страницу", () => {
    rememberLandings(summer, "2024-01-01");
    expect(landingKept(F)).toBe(false);
    expect(keptLandings()).toEqual([]);
  });
  it("другой сезон предлагаем только для размера или диаметра", () => {
    expect(otherSeason({ season: "summer" })).toBeNull(); // была кнопка «Rundefined другого сезона»
    const d = catalog()[0].diameter;
    expect(otherSeason({ season: "summer", diameter: d })).toMatchObject({ diameter: d });
  });
  it("бренд, шипы и всесезонные — без памяти", () => {
    expect(remembered({ ...F, brand: "ikon" })).toBe(false);
    expect(remembered({ ...F, season: "winter", studded: true })).toBe(false);
    expect(remembered({ ...F, season: "allseason" })).toBe(false);
    expect(remembered({ season: "summer" })).toBe(false);
  });
});
