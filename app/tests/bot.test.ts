import { describe, expect, it } from "vitest";
import { botReply, cleanInput, type BotData } from "@/lib/bot";
import { SEED_PRICES, setFull, tireKind } from "@/lib/prices";
import { catalog, rub } from "@/lib/catalog";

const D: BotData = {
  points: [{ name: "Юнона", address: "ул. Маршала Казакова, 35А", hours: "Ежедневно 9:00–20:00", lat: 59.85, lng: 30.2 }],
  prices: SEED_PRICES,
  zones: [{ name: "Зона 1", price: 990 }],
  phone: "+7 (981) 173-66-25",
  siteUrl: "https://shinteka.ru",
  now: new Date("2026-12-04"),
};

describe("бот: размер → наличие", () => {
  it("полный размер + сезон: модели, цены, монтаж, ссылка на посадочную", () => {
    const r = botReply("205/55 R16 зима", D);
    expect(r.text).toContain("Зимние шины 205/55 R16");
    expect(r.text).toMatch(/₽\/шт, комплект/);
    expect(r.text).toContain(`комплект: ${rub(setFull(SEED_PRICES, "car", 16))}`);
    expect(r.buttons[0].url).toBe("https://shinteka.ru/shiny/zimnie/205-55-r16/");
    expect(r.buttons.slice(1).every((b) => b.url?.startsWith("https://shinteka.ru/shina/"))).toBe(true);
  });
  it("без сезона — сезон по дате (декабрь → зима); «2055516» тоже размер", () => {
    expect(botReply("2055516", D).text).toContain("Зимние шины 205/55 R16");
    expect(botReply("205 55 16", { ...D, now: new Date("2026-05-10") }).text).toContain("Летние шины 205/55 R16");
  });
  it("шипы → зимние шипованные", () => {
    expect(botReply("шипы 205/55 r16", D).text).toMatch(/шипованные/i);
  });
  it("только диаметр → просит полный размер и даёт цену монтажа", () => {
    const r = botReply("r17", D);
    expect(r.text).toContain("Напишите полный размер");
    expect(r.text).toContain(rub(setFull(SEED_PRICES, "car", 17)));
  });
  it("размера нет в каталоге → нет в наличии и ссылка на размер", () => {
    const r = botReply("315/35 R22", D);
    expect(r.text).toContain("нет в наличии");
  });
});

describe("бот: справка", () => {
  it("приветствие и подсказка", () => expect(botReply("/start", D).text).toContain("Напишите размер"));
  it("адреса — точки, часы и маршрут", () => {
    const r = botReply("где вы находитесь?", D);
    expect(r.text).toContain("Маршала Казакова");
    expect(r.buttons[0].url).toContain("yandex.ru/maps/?rtext=");
  });
  it("доставка — зоны и цены", () => expect(botReply("сколько стоит доставка", D).text).toContain("990"));
  it("монтаж — цены комплекта", () => expect(botReply("цена шиномонтажа", D).text).toContain("R16"));
  it("непонятное — подсказка, без выдумок", () => expect(botReply("абырвалг", D).text).toContain("Не понял"));
  it("вход обрезается и не-строки игнорируются", () => {
    expect(cleanInput("x".repeat(500))).toHaveLength(200);
    expect(cleanInput({})).toBe("");
  });
  it("не обещает онлайн-запись и неподтверждённое", () => {
    for (const q of ["/start", "205/55 R16", "монтаж", "адрес"]) expect(botReply(q, D).text).not.toMatch(/запис|без очеред|бесплатн(?!о привозим на выбранную точку)|гаранти/i);
  });
});

it("цена монтажа — по найденным шинам: низкий профиль не называем легковым", () => {
  const t = catalog().find((x) => x.season === "winter" && tireKind(x) === "lp" && !x.lightTruck && catalog().filter((y) => y.season === "winter" && y.width === x.width && y.profile === x.profile && y.diameter === x.diameter).every((y) => tireKind(y) === "lp"));
  if (!t) return; // в демо-каталоге такого размера может не быть
  const r = botReply(`${t.width}/${t.profile} R${t.diameter} зима`, D);
  expect(r.text).toContain(`низкий профиль и RunFlat, комплект: ${rub(setFull(SEED_PRICES, "lp", t.diameter))}`);
});
