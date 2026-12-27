import { describe, expect, it } from "vitest";
import { latinWord, oldName, ruModelName } from "@/lib/ru-names";
import { foundModels, brandLandingFor, renamed, searchText } from "@/app/(site)/poisk/parse";
import { catalog } from "@/lib/catalog";

describe("русские названия моделей", () => {
  it.each([
    ["pirelli", "W-Ice ZERO", "Пирелли Айс Зеро"],
    ["pirelli", "ICE ZERO FR 3", "Пирелли Айс Зеро ФР 3"],
    ["pirelli", "SCORPION ICE ZERO 2", "Пирелли Скорпион Айс Зеро 2"],
    ["ikon", "Autograph Ice 9", "Айкон Автограф Айс 9"],
    ["ikon", "Autograph Snow C4", "Айкон Автограф Сноу C4"],
    ["gislaved", "NORD FROST 200 ID", "Гиславед Норд Фрост 200"],
    ["gislaved", "SpikeControl", "Гиславед Спайк Контрол"],
    ["pirelli", "Scorpion Verde", "Пирелли Скорпион Верде"],
    ["ikon", "Autograph Eco 3", "Айкон Автограф Эко 3"],
  ])("%s %s → %s", (b, m, ru) => expect(ruModelName(b, m)).toBe(ru));
  it("незнакомое слово или бренд — без русского названия, не выдумываем", () => {
    expect(ruModelName("pirelli", "WSZ s3")).toBeNull();
    expect(ruModelName("yokohama", "Geolandar A/T G015")).toBeNull();
    expect(ruModelName("gislaved", "One W")).toBeNull();
    expect(ruModelName("unknown", "Ice 7")).toBeNull();
  });
  it("слово запроса → как в каталоге", () => {
    expect(latinWord("зеро")).toBe("zero");
    expect(latinWord("nordico")).toBe("nordico");
  });
  it("прежние названия: самое точное первым", () => {
    expect(oldName(["нокиан", "хакапелита", "9"])).toMatchObject({ now: "Ikon Autograph", rest: ["9"] });
    expect(oldName(["hakkapeliitta"])?.now).toBe("Ikon Autograph");
    expect(oldName(["нордман", "7"])?.now).toBe("Ikon Character");
    expect(oldName(["пирелли"])).toBeNull();
  });
});

describe("поиск по сайту кириллицей (демо-каталог)", () => {
  const models = (q: string) => [...new Set(searchText(q).map((t) => `${t.brand} ${t.model}`))];
  it("бренд и модель по-русски, лишние слова не мешают", () => {
    expect(models("айкон характер айс 7")).toEqual(["Ikon Character Ice 7"]);
    expect(models("купить шины айкон характер в спб")).toEqual(["Ikon Character Ice 7"]);
    expect(models("Character Ice 7")).toEqual(["Ikon Character Ice 7"]);
  });
  it("сезон и шипы в запросе — фильтр", () => {
    const r = searchText("айкон зимние нешипованные");
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((t) => t.brandSlug === "ikon" && t.season === "winter" && !t.studded)).toBe(true);
  });
  it("прежнее название ведёт к новому; незнакомое обозначение — ко всей линейке", () => {
    expect(models("нордман 7")).toEqual(["Ikon Character Ice 7"]);
    expect(models("хакапелита r3")).toEqual(["Ikon Autograph Snow 3"]);
    expect(renamed("нокиан")?.now).toBe("Ikon Tyres");
    expect(searchText("нокиан").length).toBe(catalog().filter((t) => t.brandSlug === "ikon").length);
  });
  it("чужое и мусор — пусто", () => {
    expect(searchText("абракадабра")).toEqual([]);
    expect(searchText("шины купить")).toEqual([]);
  });
  it("один бренд кириллицей — сразу на его страницу", () => expect(brandLandingFor("айкон")).toBe("/shiny/ikon/"));
  it("модели в выдаче: точное совпадение первым, все найденные шины на месте", () => {
    const found = searchText("айкон");
    const list = foundModels(found);
    expect(list.flatMap((m) => m.items)).toHaveLength(found.length);
    const n = list.map((m) => m.line.split(/\s+/).length);
    expect(n).toEqual([...n].sort((a, b) => a - b));
  });
});
