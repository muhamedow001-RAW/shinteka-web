import { afterEach, describe, expect, it, vi } from "vitest";
import { botReply, type BotData } from "@/lib/bot";
import { cartPath, fullModel, orderStep } from "@/lib/bot-order";
import { rub } from "@/lib/catalog";
import { SEED_PRICES } from "@/lib/prices";
import { postBody, shopBotButton, type Post } from "@/lib/social";

const D: BotData = { points: [{ id: "yunona", name: "Юнона", address: "Санкт-Петербург, ул. Маршала Казакова, 35А", hours: "Ежедневно 9:00–20:00", lat: 1, lng: 2 }], prices: SEED_PRICES, zones: [], phone: "+7 (981) 173-66-25", siteUrl: "https://shinteka.ru", now: new Date("2026-12-04"), order: true };
afterEach(() => vi.unstubAllEnvs());

describe("заказ в боте", () => {
  const go = (d: BotData) => {
    let cb = botReply("205/55 R16 зима", d).buttons[0].cb!;
    const seen = [cb];
    for (let i = 0; i < 3; i++) { cb = orderStep(cb, d).reply.buttons[0].cb!; seen.push(cb); }
    return { seen, last: orderStep(cb, d) };
  };
  it("от размера до итога: каждая кнопка ведёт дальше и помещается в 64 байта", () => {
    const { seen, last } = go(D);
    expect(seen.map((x) => x[0])).toEqual(["q", "p", "m", "s"]);
    for (const x of seen) expect(Buffer.byteLength(x)).toBeLessThanOrEqual(64);
    expect(last.reply.text).toMatch(/Итого: .*₽/);
    const [, id, qty] = seen[3].split(":");
    expect(last.reply.buttons[0].url).toBe(`https://shinteka.ru${cartPath(id, +qty, "yunona", true)}`);
  });
  it("сайт не открыт: ссылок на него нет, предлагаем позвонить; имя и телефон не просим", () => {
    const d = { ...D, sitePublic: false }, { last } = go(d);
    expect(last.reply.text).toContain(D.phone);
    expect(last.reply.buttons.every((b) => !b.url)).toBe(true);
    for (const q of ["205/55 R16", "r17", "доставка"]) expect(botReply(q, d).text).not.toMatch(/на сайте/);
  });
  it("чужие и устаревшие данные кнопки не ломают бота", () => {
    const id = go(D).seen[0].slice(2);
    for (const x of ["", "q:__proto__", "s:нет", `s:${id}`, `p:${id}:0`, `m:${id}:99:yunona`, `s:${id}:1:chuzhaya:1`, "x".repeat(200)]) {
      const r = orderStep(x, D);
      expect(r.summary).toBeUndefined();
      expect(r.reply.text).toBeTruthy();
      expect(r.reply.text).not.toMatch(/NaN|undefined/);
    }
  });
  it("бренд в названии один раз", () => {
    expect(fullModel({ brand: "Ikon Tyres", model: "Ikon Character Ice 5" })).toBe("Ikon Character Ice 5");
    expect(fullModel({ brand: "Gislaved", model: "Nord Frost" })).toBe("Gislaved Nord Frost");
  });
  it("Макс кнопок заказа не получает", () => expect(botReply("205/55 R16 зима", { ...D, order: false }).buttons.every((b) => b.url && !b.cb)).toBe(true));
  it("сумма — по прайсу и цене каталога", () => {
    const { seen, last } = go(D);
    const plain = orderStep(seen[3].replace(/1$/, "0"), D);
    const num = (s: string) => Number(/Итого: ([\d\s\u00a0\u202f]+)/.exec(s)![1].replace(/\D/g, ""));
    expect(last.reply.text).toContain(`Шиномонтаж: ${rub(num(last.reply.text) - num(plain.reply.text))}`);
  });
});

describe("канал и бот продаж", () => {
  const post: Post = { id: "size:205-55-r16", title: "Т", text: "Текст", path: "/" };
  it("без бота продаж кнопки нет; с ботом — сразу нужный размер", async () => {
    vi.stubEnv("TELEGRAM_SHOP_BOT_TOKEN", "");
    vi.stubEnv("TELEGRAM_BOT_USERNAME", "shop_bot");
    expect(shopBotButton(post)).toBeNull();
    vi.stubEnv("TELEGRAM_SHOP_BOT_TOKEN", "t");
    expect(JSON.stringify(postBody("telegram", post))).toContain("https://t.me/shop_bot?start=size-205-55-r16");
    expect(JSON.stringify(postBody("max", post))).not.toContain("t.me");
    vi.stubEnv("TELEGRAM_SHOP_BOT_NAME", "panel_bot"); // бота ведёт панель: размер в ссылке он не понимает
    expect(shopBotButton(post)).toEqual({ text: expect.stringContaining("в боте"), url: expect.stringMatching(/^https:\/\/t\.me\/panel_bot\?start=(kanal|size-\d{3}-\d{2}-r\d{2})$/) });
    const { commandText } = await import("@/lib/bot-update");
    expect(commandText("/start size-205-55-r16")).toBe("205/55 R16");
    expect(commandText("/adres")).toBe("адрес");
  });
});

describe("опрос Telegram", () => {
  it("продолжает со следующего, плохое сообщение не останавливает", async () => {
    vi.stubEnv("TELEGRAM_SHOP_BOT_TOKEN", "t");
    const { pollOnce, pollingOn } = await import("@/lib/bot-poll");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true, result: [{ update_id: 5 }, { update_id: 6 }] })));
    const handle = vi.fn(async () => { throw new Error("сбой"); });
    expect(await pollOnce(0, handle)).toBe(7);
    expect(handle).toHaveBeenCalledTimes(2);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("нет сети"); }));
    expect(await pollOnce(7, handle)).toBeNull();
    vi.unstubAllGlobals();
    vi.stubEnv("TELEGRAM_POLL", "");
    expect(pollingOn()).toBe(false);
  });
});
