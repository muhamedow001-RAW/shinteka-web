import { describe, expect, it } from "vitest";
import { SEASON_CONTENT, homeSeason, seasonByDate, seasonFromQuery } from "@/lib/season";

describe("сезонная главная", () => {
  it("по дате: сентябрь–февраль — зима, март–август — лето", () => {
    expect(seasonByDate(new Date(2026, 11, 3))).toBe("winter");
    expect(seasonByDate(new Date(2027, 1, 20))).toBe("winter");
    expect(seasonByDate(new Date(2027, 2, 1))).toBe("summer");
    expect(seasonByDate(new Date(2027, 7, 31))).toBe("summer");
    expect(seasonByDate(new Date(2027, 8, 1))).toBe("winter");
  });
  it("запрос важнее настройки: ?season и utm_term", () => {
    expect(seasonFromQuery({ season: "letnie" })).toBe("summer");
    expect(seasonFromQuery({ utm_term: "купить летние шины спб" })).toBe("summer");
    expect(seasonFromQuery({ utm_term: "%D0%B7%D0%B8%D0%BC%D0%BD%D0%B8%D0%B5" })).toBe("winter");
    expect(seasonFromQuery({ utm_term: "шины 205/55 r16" })).toBeNull();
    expect(homeSeason("winter", new Date(2026, 11, 3), { season: "letnie" })).toBe("summer");
    expect(homeSeason("neutral", new Date(2026, 11, 3))).toBe("neutral");
    expect(homeSeason("auto", new Date(2027, 4, 1))).toBe("summer");
  });
  it("без сезона заголовок про оба сезона, а не только про зиму (владелец 07.12)", () => {
    expect(SEASON_CONTENT.neutral.heroTitle).toMatch(/зимние/i);
    expect(SEASON_CONTENT.neutral.heroTitle).toMatch(/летние/i);
    expect(SEASON_CONTENT.summer.hitsLink.href).toBe("/shiny/letnie/");
  });
});
