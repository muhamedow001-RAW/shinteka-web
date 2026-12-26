import { describe, expect, it } from "vitest";
import { CARS, CARS_PATH, MAKES, carPath, carRows, carTires, carsWithSize, findCar, findMake, makeCars, makePath, makeRows, pressureText } from "@/lib/cars";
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
      expect(new URL(c.source.url).hostname).toMatch(/(^|\.)(lada|haval|belgee|geely-motors|tenet-shuvalovo|changanauto|chery|voyah|kia|hyundai|skoda-avto|rolf|nissan|mazda|toyota|fordservicecontent)\.(ru|com|kz)$|(^|\.)group\.renault\.com$/);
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

describe("давление", () => {
  it("цифры разумные, размеры в подписях — из списка машины, источник и дата есть", () => {
    const withNorm = CARS.filter((c) => c.pressure);
    expect(withNorm.length).toBeGreaterThan(10);
    for (const c of withNorm) {
      const p = c.pressure!;
      expect(p.source.url).toMatch(/^https:/);
      expect(p.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const known = c.sizes.map((x) => `${x.width}/${x.profile} R${x.diameter}`);
      for (const r of p.rows) {
        for (const n of [r.front, r.rear, r.fullFront ?? 2, r.fullRear ?? 2]) { expect(n).toBeGreaterThanOrEqual(1.8); expect(n).toBeLessThanOrEqual(3.2); }
        expect(r.fullFront === undefined).toBe(r.fullRear === undefined);
        if (r.fullRear !== undefined) expect(r.fullRear).toBeGreaterThanOrEqual(r.rear);
        for (const [size] of r.label.matchAll(/\d{3}\/\d{2} R\d{2}/g)) expect(known, c.slug).toContain(size);
      }
    }
  });
  it("короткий ответ: оси, загрузка, без выдуманных цифр", () => {
    expect(pressureText(findCar("lada-vesta")!)).toBe("2,2 бар на всех колёсах");
    expect(pressureText(findCar("lada-granta")!)).toBe("2,0 бар на всех колёсах, при полной загрузке 2,0 бар спереди и 2,2 бар сзади");
    expect(pressureText(findCar("lada-niva-legend")!)).toBe("2,1 бар спереди и 1,9 бар сзади");
    // сотые не округляем: 2,55 — не 2,5 и не 2,6
    expect(pressureText(findCar("kia-sorento")!)).toBe("2,4 бар на всех колёсах, при полной загрузке 2,55 бар спереди и 2,75 бар сзади");
    expect(pressureText(findCar("haval-jolion")!)).toBeNull();
    expect(pressureText(findCar("haval-f7")!)).toBeNull();
  });
});

describe("марки машин", () => {
  it("у марки две машины и больше, адрес не занят машиной, размеры в тексте — из проверенного списка", () => {
    for (const m of MAKES) {
      const cars = makeCars(m);
      expect(cars.length).toBeGreaterThan(1);
      expect(findCar(m.slug)).toBeNull();
      const known = new Set(cars.flatMap((c) => c.sizes.map((x) => `${x.width}/${x.profile} R${x.diameter}`)));
      for (const [size] of m.about.matchAll(/\d{3}\/\d{2} R\d{2}/g)) expect(known, `${m.slug}: ${size}`).toContain(size);
    }
  });
  it("в размере — самый недорогой полный комплект, шипы и липучка отдельно; слабую по нагрузке, RunFlat и другой сезон не берём", () => {
    const niva = makeCars(findMake("niva")!);
    const got = makeRows(SEED_PRICES, niva, "winter", [
      tire({ id: "a", price: 9000 }), tire({ id: "b", model: "Character Ice 8", price: 7000 }), tire({ id: "low", model: "X", price: 3000, loadIndex: "94" }),
      tire({ id: "rf", model: "Y", price: 3500, runflat: true }), tire({ id: "few", model: "Z", price: 4000, stock: [{ pointId: "supplier", qty: 2, readyDate: "" }] }),
      tire({ id: "f", studded: false, price: 8000 }), tire({ id: "s", season: "summer", studded: false, price: 5000 }),
    ]);
    expect(got.map((r) => [r.row.price, r.row.note, r.row.set])).toEqual([[7000, "с шипами", 4 * 7000 + 4600], [8000, "липучка", 4 * 8000 + 4600]]);
    expect(got[0].cars).toEqual(["LADA Niva Travel"]);
  });
});

describe("машины на странице размера", () => {
  it("размер → машины; без размера — пусто", () => {
    expect(carsWithSize({ width: 185, profile: 65, diameter: 15 }).map((c) => c.slug)).toEqual(expect.arrayContaining(["lada-vesta", "kia-rio", "hyundai-solaris"]));
    expect(carsWithSize({ diameter: 15 })).toEqual([]);
  });
});

describe("поиск по машине", () => {
  const to = (slug: string) => carPath({ slug });
  it.each([
    ["шины на весту", to("lada-vesta")], ["размер шин лада веста св кросс", to("lada-vesta")], ["веста r16", to("lada-vesta")], ["Гранта", to("lada-granta")], ["мазда 6", to("mazda-6")], ["мазда сх 5", to("mazda-cx-5")], ["шины на мазду", to("mazda")],
    ["размер шин нива легенд", to("lada-niva-legend")], ["нива 2121", to("lada-niva-legend")], ["Нива Тревел", to("lada-niva-travel")],
    ["хавал джолион", to("haval-jolion")], ["haval h9 шины", to("haval-h9")], ["шины на ниву", makePath({ slug: "niva" })], ["шины лада нива r16", makePath({ slug: "niva" })], ["шины на ниву шевроле", makePath({ slug: "niva" })], ["шины на ладу", makePath({ slug: "lada" })], ["хавал", makePath({ slug: "haval" })], ["шины на рено", makePath({ slug: "renault" })], ["шины на форд", CARS_PATH],
    ["мазда сх5", to("mazda-cx-5")], ["mazda cx-5 зимние", to("mazda-cx-5")], ["рав 4", to("toyota-rav4")], ["ниссан кашкай", to("nissan-qashqai")], ["форд фокус 2", to("ford-focus")], ["x-trail", to("nissan-x-trail")],
    ["шины на газель", "/shiny/legkogruzovye/"],
    ["шины на киа рио", to("kia-rio")], ["белджи х50", to("belgee-x50")], ["джили кулрей", to("geely-coolray")], ["размер шин кулрей", to("geely-coolray")], ["Хавал Ф7 зимние", to("haval-f7")], ["tiggo 7 pro max", to("chery-tiggo-7-pro-max")], ["чери тигго 7 про", to("chery-tiggo-7-pro")], ["шины тигго 4", to("chery-tiggo-4-pro")], ["давление в шинах тигго 8", to("chery-tiggo-8")], ["тенет т7", to("tenet-t7")], ["changan uni-s", to("changan-uni-s")],
    ["крета", to("hyundai-creta")], ["давление в шинах веста", to("lada-vesta")], ["какое давление в шинах нива", makePath({ slug: "niva" })], ["шины на дастер r16", to("renault-duster")], ["шины на киа", makePath({ slug: "kia" })],
  ])("%s → %s", (q, path) => expect(carLandingFor(q)).toBe(path));
  it.each(["205/55 r16", "зимние шины", "пирелли айс зеро", "веста 185/65 r15", "инвестиции", "шины с шипами", "риск"])("%s — не машина", (q) => expect(carLandingFor(q)).toBeNull());
});
