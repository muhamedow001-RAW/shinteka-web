/**
 * Откуда удобно приехать на точку. Людей из соседних городов и районов («шиномонтаж Кудрово», «… Всеволожск») сами точки
 * не покрывают адресом, поэтому называем ближайшие места и расстояние по прямой (координаты — OpenStreetMap, 27.12.2026).
 * Свои страницы под такие города не заводим: точки там нет, это была бы обманка.
 */
export type NearPlace = { where: string; km: number };

export const NEAR: Record<string, { title: string; places: NearPlace[] }> = {
  yunona: { title: "Рядом: Кировский завод, Проспект Ветеранов", places: [
    { where: "метро «Проспект Ветеранов»", km: 3 },
    { where: "метро «Кировский завод»", km: 3.5 },
  ] },
  rustaveli: { title: "Рядом: Мурино, Гражданский проспект", places: [
    { where: "метро «Академическая»", km: 2 },
    { where: "метро «Гражданский проспект»", km: 3.5 },
    { where: "Мурино", km: 5 },
  ] },
  yanino: { title: "Рядом: Кудрово, Колтуши, Всеволожск", places: [
    { where: "Заневка", km: 3 },
    { where: "Кудрово", km: 5 },
    { where: "Колтуши", km: 5 },
    { where: "Всеволожск", km: 10 },
  ] },
};

const km = (n: number) => `${String(n).replace(".", ",")} км`;
export const nearText = (id: string) => NEAR[id]?.places.map((p) => `${p.where} — около ${km(p.km)}`).join(", ");
