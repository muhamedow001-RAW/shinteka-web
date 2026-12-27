/**
 * Полные названия моделей вместо сокращений поставщика: «G015» → «Geolandar A/T G015», «SC VERDE» → «Scorpion Verde».
 * Ищут полными названиями (Вордстат, СПб и область, 27.12.2026, в мес.): «yokohama geolandar» 1413, «yokohama bluearth» 948,
 * «pirelli scorpion verde» 601 — а страница «Шины Yokohama G015» под такой запрос не попадает.
 * Названия Yokohama — с yokohama.ru (каталоги летних и зимних шин). Нет кода в списке — остаётся как у поставщика, не угадываем.
 */
const YOKOHAMA: Record<string, string> = {
  AE51: "BluEarth-GT", AE61: "BluEarth-XT", ES32: "BluEarth-Es", ES32A: "BluEarth-Es",
  V107: "Advan Sport", V701: "Advan Fleva", PA02: "Parada Spec-X",
  G015: "Geolandar A/T", G056: "Geolandar H/T", G057: "Geolandar X-CV", G058: "Geolandar CV",
  V905: "BluEarth-Winter", V906: "BluEarth-Winter", G075: "iceGuard Studless",
  IG55: "iceGuard Stud", IG65: "iceGuard Stud", IG60: "iceGuard Studless", IG60A: "iceGuard Studless",
};
const PIRELLI: [RegExp, string][] = [
  [/^SC VERDE\b/i, "Scorpion Verde"],
  [/^SC ATR\b/i, "Scorpion ATR"],
  [/^P[- ]ZERO\b/i, "P Zero"], // у поставщика и «P-ZERO», и «P ZERO» — это одна модель
  [/^WSZ s3\b/i, "Winter Sottozero Serie III"],
];

/** Повторный вызов ничего не меняет: полное название под правила уже не подходит */
export function fullModelName(brandSlug: string, model: string): string {
  if (brandSlug === "yokohama") {
    const m = model.match(/^([a-z]{1,2}\d{2,3}[a-z]?)(?=\s|$)(.*)$/i);
    const line = m && YOKOHAMA[m[1].toUpperCase()];
    return line ? `${line} ${m[1].toUpperCase().replace(/^IG/, "iG")}${m[2]}` : model;
  }
  if (brandSlug === "pirelli") {
    const hit = PIRELLI.find(([re]) => re.test(model));
    return hit ? model.replace(hit[0], hit[1]) : model;
  }
  return model;
}
