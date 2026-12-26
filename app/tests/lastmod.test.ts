import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CARS, MAKES, carPath, carTires, makePath } from "@/lib/cars";
import { applyFilter, brandsInStock, catalog, filterPath } from "@/lib/catalog";
import { currentSigs, mergeLastmod, stampLastmod, tiresOfPath, tiresSig } from "@/lib/lastmod";
import { brandModels, modelDiamPath, modelDiameters } from "@/lib/models";

describe("дата изменения страниц каталога (карта сайта)", () => {
  let dir = "";
  beforeEach(() => vi.stubEnv("SHINTEKA_DATA_DIR", (dir = mkdtempSync(path.join(tmpdir(), "lastmod-")))));
  afterEach(() => vi.unstubAllEnvs());

  it("отпечаток меняют цена, наличие и состав, а порядок и точный остаток — нет", () => {
    const [a, b] = catalog();
    expect(tiresSig([a, b])).toBe(tiresSig([b, a]));
    expect(tiresSig([{ ...a, price: a.price + 100 }, b])).not.toBe(tiresSig([a, b]));
    expect(tiresSig([a])).not.toBe(tiresSig([a, b]));
    const more = { ...a, stock: a.stock.map((s) => ({ ...s, qty: s.qty + 4 })) };
    expect(tiresSig([more])).toBe(tiresSig([a]));
    expect(tiresSig([{ ...a, stock: [] }])).not.toBe(tiresSig([a]));
  });

  it("дата ставится при первой встрече и при изменении, иначе остаётся; ушедшие страницы забываются", () => {
    const one = mergeLastmod({}, { "/a/": "1", "/b/": "1" }, "2027-01-01T00:00:00Z");
    const two = mergeLastmod(one, { "/a/": "1", "/b/": "2", "/c/": "1" }, "2027-02-01T00:00:00Z");
    expect(two["/a/"].at).toBe("2027-01-01T00:00:00Z");
    expect(two["/b/"].at).toBe("2027-02-01T00:00:00Z");
    expect(two["/c/"].at).toBe("2027-02-01T00:00:00Z");
    expect(mergeLastmod(two, { "/a/": "1" }, "2027-03-01T00:00:00Z")).toEqual({ "/a/": two["/a/"] });
  });

  it("страница зависит от своих шин: фильтр, модель, модель + диаметр", () => {
    const brand = brandsInStock()[0];
    expect(tiresOfPath(filterPath({ brand: brand.slug }))).toEqual(applyFilter({ brand: brand.slug }));
    const m = brandModels(catalog(), brand.slug)[0];
    expect(tiresOfPath(`/shiny/${m.brandSlug}/${m.slug}/`)).toEqual(m.items);
    const d = modelDiameters(m)[0].d;
    expect(tiresOfPath(modelDiamPath(m, d))).toEqual(m.items.filter((t) => t.diameter === d));
    expect(tiresOfPath("/shiny/net-takogo/net-takoy/")).toEqual([]);
  });

  it("у страниц машин и марок тоже есть дата: меняется от цены подходящей шины", () => {
    const list = catalog();
    const car = CARS.find((c) => c.sizes.some((x) => carTires(x, list).length))!;
    const own = car.sizes.flatMap((x) => carTires(x, list))[0];
    const was = currentSigs([], list), now = currentSigs([], list.map((t) => (t.id === own.id ? { ...t, price: t.price + 100 } : t)));
    for (const p of [...CARS.map(carPath), ...MAKES.map(makePath)]) expect(was[p]).toBeTruthy();
    expect(now[carPath(car)]).not.toBe(was[carPath(car)]);
    const other = CARS.find((c) => !c.sizes.some((x) => carTires(x, list).some((t) => t.id === own.id)))!;
    expect(now[carPath(other)]).toBe(was[carPath(other)]);
  });

  it("повторный расчёт на том же каталоге дату не двигает, файл хранит все страницы", () => {
    const paths = ["/shiny/", filterPath({ season: "winter" })];
    const first = stampLastmod(paths, new Date("2027-01-10T10:00:00Z"));
    expect(first["/shiny/"].at).toBe("2027-01-10T10:00:00Z");
    expect(first[`/shina/${catalog()[0].slug}/`].at).toBe("2027-01-10T10:00:00Z");
    const saved = JSON.parse(readFileSync(path.join(dir, "lastmod.json"), "utf8"));
    expect(Object.keys(saved).length).toBe(Object.keys(currentSigs(paths)).length);
    // «после перезапуска»: память пуста (другой список адресов), файл тот же — даты прежние
    const again = stampLastmod([...paths, filterPath({ season: "summer" })], new Date("2027-02-20T10:00:00Z"));
    expect(again["/shiny/"].at).toBe("2027-01-10T10:00:00Z");
    expect(again[filterPath({ season: "summer" })].at).toBe("2027-02-20T10:00:00Z");
  });
});
