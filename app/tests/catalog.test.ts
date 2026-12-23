import { describe, expect, it } from "vitest";
import {
  brandsInStock, canonicalFilter, canonicalPath, catalog, popularSizes, rubberTitle, isLightTruck, isRunflat, isSuv, sizeFull, MIN_LANDING, applyFilter, filterPath, filterTitle, listingTitle, parseSegments, rub,
} from "@/lib/catalog";

describe("parseSegments", () => {
  it("пустой путь — пустой фильтр", () => {
    expect(parseSegments([])).toEqual({});
  });
  it("сезон", () => {
    expect(parseSegments(["zimnie"])).toEqual({ season: "winter" });
    expect(parseSegments(["letnie"])).toEqual({ season: "summer" });
    expect(parseSegments(["vsesezonnye"])).toEqual({ season: "allseason" });
  });
  it("размер", () => {
    expect(parseSegments(["205-55-r16"])).toEqual({ width: 205, profile: 55, diameter: 16 });
  });
  it("диаметр", () => {
    expect(parseSegments(["r17"])).toEqual({ diameter: 17 });
  });
  it("бренд из каталога", () => {
    const b = brandsInStock()[0].slug;
    expect(parseSegments([b])).toEqual({ brand: b });
  });
  it("шипы", () => {
    expect(parseSegments(["shipovannye"])).toEqual({ studded: true });
    expect(parseSegments(["neshipovannye"])).toEqual({ studded: false });
  });
  it("комбинация в любом порядке", () => {
    expect(parseSegments(["205-55-r16", "ikon", "zimnie", "shipovannye"])).toEqual({
      season: "winter", brand: "ikon", studded: true, width: 205, profile: 55, diameter: 16,
    });
  });
  it.each([
    [["nonsense"]],
    [["zimnie", "letnie"]], // второй сезон
    [["205-55-16"]],
    [["2055-55-r16"]],
    [["r1"]],
    [["ZIMNIE"]],
    [["zimnie", ""]],
    [["../etc"]],
    [["unknown-brand"]],
  ])("мусор %j → null", (segs) => {
    expect(parseSegments(segs)).toBeNull();
  });
});

describe("filterPath", () => {
  it("корень каталога", () => {
    expect(filterPath({})).toBe("/shiny/");
  });
  it("канонический порядок: сезон/бренд/шипы/размер", () => {
    expect(filterPath({ width: 205, profile: 55, diameter: 16, studded: true, brand: "ikon", season: "winter" }))
      .toBe("/shiny/zimnie/ikon/shipovannye/205-55-r16/");
    expect(filterPath({ studded: false, season: "winter" })).toBe("/shiny/zimnie/neshipovannye/");
  });
  it("только диаметр — r16; неполный размер — тоже диаметр", () => {
    expect(filterPath({ diameter: 16 })).toBe("/shiny/r16/");
    expect(filterPath({ width: 205, diameter: 16 })).toBe("/shiny/r16/");
  });
  it("parse(filterPath(f)) == f, путь каноничен независимо от порядка", () => {
    const f = parseSegments(["205-55-r16", "shipovannye", "zimnie"])!;
    const p = filterPath(f);
    expect(p).toBe("/shiny/zimnie/shipovannye/205-55-r16/");
    expect(parseSegments(p.split("/").filter(Boolean).slice(1))).toEqual(f);
  });
});

describe("applyFilter", () => {
  it("без фильтра — весь каталог", () => {
    expect(applyFilter({})).toHaveLength(catalog().length);
  });
  it("каждое условие соблюдается", () => {
    const res = applyFilter({ season: "winter", width: 205, profile: 55, diameter: 16 });
    expect(res.length).toBeGreaterThan(0);
    for (const t of res) expect([t.season, t.width, t.profile, t.diameter]).toEqual(["winter", 205, 55, 16]);
  });
  it("studded=false отличается от undefined", () => {
    const all = applyFilter({ season: "winter" });
    const no = applyFilter({ season: "winter", studded: false });
    const yes = applyFilter({ season: "winter", studded: true });
    expect(no.every((t) => !t.studded)).toBe(true);
    expect(yes.every((t) => t.studded)).toBe(true);
    expect(no.length + yes.length).toBe(all.length);
  });
  it("бренд и свой список", () => {
    const list = catalog().slice(0, 5);
    expect(applyFilter({ brand: list[0].brandSlug }, list).every((t) => t.brandSlug === list[0].brandSlug)).toBe(true);
    expect(applyFilter({ brand: "nope" }, list)).toEqual([]);
  });
});

describe("filterTitle", () => {
  it("варианты заголовка", () => {
    expect(filterTitle({})).toBe("Шины");
    expect(filterTitle({ season: "winter" })).toBe("Зимние шины");
    expect(filterTitle({ season: "winter", studded: true })).toBe("Зимние шипованные шины");
    expect(filterTitle({ season: "summer", width: 205, profile: 55, diameter: 16 })).toBe("Летние шины 205/55 R16");
    expect(filterTitle({ diameter: 17 })).toBe("Шины R17");
    expect(filterTitle({ brand: "ikon", studded: false })).toBe("Нешипованные шины Ikon");
  });
});

describe("константы и форматирование", () => {
  it("MIN_LANDING = 3", () => {
    expect(MIN_LANDING).toBe(3);
  });
  it("rub: разделитель тысяч и знак ₽", () => {
    const norm = (s: string) => s.replace(/[  ]/g, " ");
    expect(norm(rub(5200))).toBe("5 200 ₽");
    expect(norm(rub(1234567))).toBe("1 234 567 ₽");
    expect(rub(0)).toBe("0 ₽");
  });
  it("каталог детерминирован: уникальные id и slug, цены > 0", () => {
    expect(new Set(catalog().map((t) => t.id)).size).toBe(catalog().length);
    expect(new Set(catalog().map((t) => t.slug)).size).toBe(catalog().length);
    expect(catalog().every((t) => t.price > 0 && t.stock.length > 0)).toBe(true);
  });
});

describe("лёгкогрузовые (C): признак и размер с буквой C", () => {
  it("isLightTruck только по признаку из фида", () => {
    expect(isLightTruck({ lightTruck: true })).toBe(true);
    expect(isLightTruck({})).toBe(false);
  });
  it("sizeFull: 185/75 R16C у лёгкогрузовой, без C у легковой", () => {
    expect(sizeFull({ width: 185, profile: 75, diameter: 16, lightTruck: true })).toBe("185/75 R16C");
    expect(sizeFull({ width: 205, profile: 55, diameter: 16 })).toBe("205/55 R16");
  });
});

describe("isSuv — шины для кроссоверов по маркировке производителя", () => {
  it("SUV и 4x4 в названии модели — да", () => {
    expect(isSuv({ model: "Ikon Autograph Ice 9 SUV" })).toBe(true);
    expect(isSuv({ model: "NORD FROST 200 ID FR SUV" })).toBe(true);
    expect(isSuv({ model: "SUV Ice" })).toBe(true);
    expect(isSuv({ model: "Wintercraft 4x4" })).toBe(true);
  });
  it("без маркировки и внутри слова — нет (не гадаем по размеру)", () => {
    expect(isSuv({ model: "Nordman 8" })).toBe(false);
    expect(isSuv({ model: "Suvorov 1" })).toBe(false);
    expect(isSuv({ model: "X4x45" })).toBe(false);
  });
});

describe("isRunflat — только по признаку из фида", () => {
  it("runflat: true — да, false — нет", () => {
    expect(isRunflat({ runflat: true })).toBe(true);
    expect(isRunflat({ runflat: false })).toBe(false);
  });
});

describe("каноническая страница и популярные размеры", () => {
  const pathOf = (f: Parameters<typeof filterPath>[0]) => canonicalPath(f);
  it("canonical ведёт на страницу с тем же набором шин и сам себе каноничен", () => {
    for (const s of popularSizes()) for (const f of [{}, { season: "winter" as const }, { season: "winter" as const, studded: true }]) {
      const x = { ...f, width: s.width, profile: s.profile, diameter: s.diameter };
      const c = canonicalFilter(x);
      expect(applyFilter(c).map((t) => t.id)).toEqual(applyFilter(x).map((t) => t.id));
      expect(pathOf(c)).toBe(filterPath(c));
    }
  });
  it("размер одного сезона → сезонная страница; двух сезонов → остаётся сам", () => {
    let one = 0, two = 0;
    for (const s of popularSizes()) {
      const f = { width: s.width, profile: s.profile, diameter: s.diameter };
      const seasons = new Set(applyFilter(f).map((t) => t.season));
      if (seasons.size > 1) { two++; expect(pathOf(f)).toBe(filterPath(f)); }
      else if (!seasons.has("allseason")) { one++; expect(pathOf(f)).toBe(filterPath({ ...f, season: [...seasons][0] })); }
    }
    expect(one + two).toBeGreaterThan(0);
  });
  it("корневые страницы и пустые фильтры не меняются", () => {
    for (const f of [{}, { season: "winter" as const }, { season: "summer" as const }, { season: "winter" as const, studded: true }, { width: 999, profile: 99, diameter: 99 }]) expect(pathOf(f)).toBe(filterPath(f));
  });
  it("популярные размеры: спрос первым, только в наличии", () => {
    const list = popularSizes();
    expect(list[0].slug).toBe("205-55-r16");
    expect(new Set(list.map((s) => s.slug)).size).toBe(list.length);
    for (const s of popularSizes("summer")) expect(applyFilter({ season: "summer", width: s.width, profile: s.profile, diameter: s.diameter }).length).toBeGreaterThan(0);
  });
  it("«резина» — в нужном роде", () => {
    expect(rubberTitle({ season: "winter", studded: true, diameter: 16 })).toBe("Зимняя шипованная резина R16");
    expect(rubberTitle({ season: "winter", studded: false })).toBe("Зимняя резина без шипов (липучка)");
    expect(rubberTitle({})).toBe("Резина");
  });
});

describe("listingTitle", () => {
  const f = { width: 205, profile: 75, diameter: 16 };
  it("в размере только лёгкогрузовые — «R16C», как на боковине", () => {
    expect(listingTitle(f, [{ lightTruck: true }, { lightTruck: true }])).toBe("Шины 205/75 R16C");
  });
  it("смешанный размер и пустой — без C", () => {
    expect(listingTitle(f, [{ lightTruck: true }, {}])).toBe("Шины 205/75 R16");
    expect(listingTitle(f, [])).toBe("Шины 205/75 R16");
  });
  it("без размера (диаметр) — без C", () => {
    expect(listingTitle({ diameter: 16 }, [{ lightTruck: true }])).toBe("Шины R16");
  });
});
