import { describe, expect, it } from "vitest";
import { fullModelName } from "@/lib/model-names";
import { mergeSeen, type SeenFile } from "@/lib/models-seen";
import { modelSlug } from "@/lib/models";

describe("полные названия моделей вместо сокращений поставщика", () => {
  it.each([
    ["yokohama", "G015", "Geolandar A/T G015"],
    ["yokohama", "AE61", "BluEarth-XT AE61"],
    ["yokohama", "IG60A", "iceGuard Studless iG60A"],
    ["yokohama", "V999", "V999"], // незнакомый код не угадываем
    ["pirelli", "SC VERDE All-Season SUV", "Scorpion Verde All-Season SUV"],
    ["pirelli", "P-ZERO SUV", "P Zero SUV"],
    ["pirelli", "P ZERO", "P Zero"],
    ["pirelli", "WSZ s3", "Winter Sottozero Serie III"],
    ["pirelli", "W-Ice ZERO", "W-Ice ZERO"],
    ["ikon", "G015", "G015"],
  ])("%s «%s» → «%s»", (b, from, to) => {
    expect(fullModelName(b, from)).toBe(to);
    expect(fullModelName(b, to)).toBe(to); // повторный вызов ничего не меняет
  });

  it("«P-ZERO», «P ZERO» и «P-ZERO SUV» — одна страница", () => {
    expect(new Set(["P-ZERO", "P ZERO", "P-ZERO SUV"].map((m) => modelSlug("Pirelli", fullModelName("pirelli", m))))).toEqual(new Set(["p-zero"]));
  });

  it("память о моделях переезжает на полное название, второй страницы «нет в наличии» не остаётся", () => {
    const seen = (slug: string, line: string, count: number, size: string) => ({ brandSlug: "pirelli", slug, brand: "Pirelli", line, name: `Pirelli ${line}`, season: "summer" as const, studded: false, hasSuv: false, sizes: [size], count, cards: [`pirelli-${slug}`], seenAt: "2026-12-27" });
    const prev: SeenFile = { "pirelli/sc-verde": seen("sc-verde", "SC VERDE", 9, "225/55 R19"), "pirelli/scorpion-verde": seen("scorpion-verde", "Scorpion Verde", 2, "235/65 R17"), "pirelli/w-ice-zero": seen("w-ice-zero", "W-Ice ZERO", 5, "205/55 R16") };
    const out = mergeSeen(prev, [], "2026-12-28");
    expect(Object.keys(out).sort()).toEqual(["pirelli/scorpion-verde", "pirelli/w-ice-zero"]);
    expect(out["pirelli/scorpion-verde"]).toMatchObject({ line: "Scorpion Verde", name: "Pirelli Scorpion Verde", count: 9, sizes: ["225/55 R19", "235/65 R17"], cards: ["pirelli-sc-verde", "pirelli-scorpion-verde"] });
    expect(out["pirelli/w-ice-zero"]).toEqual(prev["pirelli/w-ice-zero"]);
  });
});
