import { describe, expect, it } from "vitest";
import { SEASON_CONTENT, homeSeason, offerSeason, seasonByDate, seasonFromQuery, seasonRank } from "@/lib/season";

describe("сезонная главная", () => {
  it("по дате: сентябрь–февраль — зима, март–август — лето", () => {
    expect(seasonByDate(new Date(2026, 11, 3))).toBe("winter");
    expect(seasonByDate(new Date(2027, 1, 20))).toBe("winter");
    expect(seasonByDate(new Date(2027, 2, 1))).toBe("summer");
    expect(seasonByDate(new Date(2027, 7, 31))).toBe("summer");
    expect(seasonByDate(new Date(2027, 8, 1))).toBe("winter");
  });
  it("граница сезона — полночь по Москве, а не по часам сервера", () => {
    expect(seasonByDate(new Date("2027-02-28T20:59:00Z"))).toBe("winter");
    expect(seasonByDate(new Date("2027-02-28T21:01:00Z"))).toBe("summer");
  });
  it("порядок в списках: сезон покупки, всесезонные, другой сезон", () => {
    const order = (d: string) => (["winter", "allseason", "summer"] as const).toSorted((a, b) => seasonRank(a, new Date(d)) - seasonRank(b, new Date(d)));
    expect(order("2027-03-15T09:00:00Z")).toEqual(["summer", "allseason", "winter"]);
    expect(order("2026-09-15T09:00:00Z")).toEqual(["winter", "allseason", "summer"]);
  });
  it("летние ещё не приехали — в марте предлагаем то, что есть; пустой каталог — по дате", () => {
    const march = new Date("2027-03-15T09:00:00Z");
    expect(offerSeason([{ season: "winter" }], march)).toBe("winter");
    expect(offerSeason([{ season: "winter" }, { season: "summer" }], march)).toBe("summer");
    expect(offerSeason([], march)).toBe("summer");
    expect(homeSeason("auto", march, {}, [{ season: "winter" }])).toBe("winter");
    expect(homeSeason("summer", march, {}, [{ season: "winter" }])).toBe("summer"); // выбор владельца в админке важнее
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
