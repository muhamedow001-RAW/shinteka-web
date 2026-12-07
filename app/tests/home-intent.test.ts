import { describe, expect, it } from "vitest";
import { homeIntent, intentFilter, intentTitle } from "@/app/(site)/home-intent";
import { applyFilter } from "@/lib/catalog";
import { heroSeason, homeSeason } from "@/lib/season";

const DEC = new Date("2026-12-07T12:00:00+03:00");

describe("главная под запрос посетителя", () => {
  it("без сигнала: заголовок общий, подборки — по дате", () => {
    expect(heroSeason("auto", {})).toBe("neutral");
    expect(homeSeason("auto", DEC, {})).toBe("winter");
    expect(homeIntent({})).toBeNull();
  });

  it("реклама «зимние»/«летние» — заголовок про этот сезон", () => {
    expect(heroSeason("auto", { utm_term: "летние шины спб" })).toBe("summer");
    expect(heroSeason("auto", { season: "zimnie" })).toBe("winter");
    expect(homeIntent({ utm_term: "%D0%BB%D0%B5%D1%82%D0%BD%D0%B8%D0%B5" })?.season).toBe("summer");
  });

  it("ключевая фраза с размером, шипами и брендом → заголовок и подборка под неё", () => {
    const i = homeIntent({ utm_term: "купить шипованные шины cordiant 205/55 r16" })!;
    expect(i).toMatchObject({ season: "winter", studded: true, size: { width: 205, profile: 55, diameter: 16 }, brand: { slug: "cordiant" } });
    expect(intentTitle(i)).toBe("Зимние шипованные шины Cordiant 205/55 R16 в Санкт-Петербурге — с монтажом в день покупки");
    expect(applyFilter(intentFilter(i)).length).toBeGreaterThan(0); // пустую подборку ослабляем
  });

  it("только размер — «Шины 205/55 R16…», только диаметр — «… R17»", () => {
    expect(intentTitle(homeIntent({ utm_term: "шины 205 55 16" })!)).toBe("Шины 205/55 R16 в Санкт-Петербурге — с монтажом в день покупки");
    expect(intentTitle(homeIntent({ utm_term: "летняя резина r17" })!)).toBe("Летние шины R17 в Санкт-Петербурге — с монтажом в день покупки");
  });
});
