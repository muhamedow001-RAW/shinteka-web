import { describe, expect, it } from "vitest";
import { CARS, CARS_PATH, carPath, carRows, carTires, findCar } from "@/lib/cars";
import { SEED_PRICES } from "@/lib/prices";
import type { Tire } from "@/lib/types";
import { carLandingFor } from "@/app/(site)/poisk/parse";

const tire = (over: Partial<Tire>): Tire => ({
  id: "1", slug: "x", brand: "Ikon", brandSlug: "ikon", model: "Autograph Ice 9", width: 215, profile: 65, diameter: 16, loadIndex: "98", speedIndex: "T", season: "winter", studded: true, runflat: false, dotYear: 0, price: 9000,
  euGrip: "C", euNoise: 70, country: "", stock: [{ pointId: "supplier", qty: 8, readyDate: "" }], ...over,
} as Tire);

describe("машины", () => {
  it("у каждой — официальный источник, дата сверки и разумные размеры; адреса не повторяются", () => {
    expect(new Set(CARS.map((c) => c.slug)).size).toBe(CARS.length);
    for (const c of CARS) {
      expect(new URL(c.source.url).hostname).toMatch(/(^|\.)(lada|haval|belgee|geely-motors|tenet-shuvalovo|changanauto|chery|voyah|kia|hyundai|skoda-avto)\.(ru|com)$|(^|\.)group\.renault\.com$/);
      expect(new Set(c.sizes.map((x) => `${x.width}/${x.profile} R${x.diameter}`)).size).toBe(c.sizes.length);
      expect(c.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(c.sizes.length).toBeGreaterThan(0);
      for (const x of c.sizes) { expect(x.width % 5).toBe(0); expect(x.diameter).toBeGreaterThanOrEqual(14); }
    }
  });
  it("шину с меньшим индексом нагрузки и лёгкогрузовую не предлагаем", () => {
    const size = findCar("lada-niva-travel")!.sizes.find((x) => x.diameter === 16)!;
    const got = carTires(size, [tire({ id: "ok" }), tire({ id: "xl", loadIndex: "102" }), tire({ id: "low", loadIndex: "96" }), tire({ id: "c", loadIndex: "109/107", lightTruck: true }), tire({ id: "other", width: 205 })]);
    expect(got.map((t) => t.id).sort()).toEqual(["ok", "xl"]);
  });
  it("комплект с монтажом: внедорожник — по второй таблице прайса; меньше четырёх шин — без итога", () => {
    expect(carRows(SEED_PRICES, { big: true }, [tire({})])[0].set).toBe(4 * 9000 + 4600);
    expect(carRows(SEED_PRICES, { big: false }, [tire({})])[0].set).toBe(4 * 9000 + 3600);
    expect(carRows(SEED_PRICES, { big: true }, [tire({ stock: [{ pointId: "supplier", qty: 2, readyDate: "" }] })])[0]).toMatchObject({ set: null, qty: 2 });
  });
  it("одна модель — одна строка, шипы и липучка — разные", () => {
    expect(carRows(SEED_PRICES, { big: false }, [tire({}), tire({ id: "2", price: 8000 }), tire({ id: "3", studded: false })]).map((r) => [r.note, r.price])).toEqual([["с шипами", 8000], ["липучка", 9000]]);
  });
});

describe("поиск по машине", () => {
  const to = (slug: string) => carPath({ slug });
  it.each([
    ["шины на весту", to("lada-vesta")], ["размер шин лада веста св кросс", to("lada-vesta")], ["веста r16", to("lada-vesta")], ["Гранта", to("lada-granta")],
    ["размер шин нива легенд", to("lada-niva-legend")], ["нива 2121", to("lada-niva-legend")], ["Нива Тревел", to("lada-niva-travel")],
    ["хавал джолион", to("haval-jolion")], ["haval h9 шины", to("haval-h9")], ["шины на ниву", CARS_PATH], ["хавал", CARS_PATH],
    ["шины на киа рио", to("kia-rio")], ["белджи х50", to("belgee-x50")], ["Хавал Ф7 зимние", to("haval-f7")], ["tiggo 7 pro max", to("chery-tiggo-7-pro")], ["тенет т7", to("tenet-t7")], ["changan uni-s", to("changan-uni-s")],
    ["крета", to("hyundai-creta")], ["шины на дастер r16", to("renault-duster")], ["шины на киа", CARS_PATH],
  ])("%s → %s", (q, path) => expect(carLandingFor(q)).toBe(path));
  it.each(["205/55 r16", "зимние шины", "пирелли айс зеро", "веста 185/65 r15", "инвестиции", "шины с шипами", "риск"])("%s — не машина", (q) => expect(carLandingFor(q)).toBeNull());
});
