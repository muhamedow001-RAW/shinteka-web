import { describe, expect, it } from "vitest";
import { maxIncoming, maxMessage } from "@/lib/bot-max";

describe("бот Макс: входящие события", () => {
  it("сообщение в личном диалоге → user_id и текст", () => {
    const u = { update_type: "message_created", timestamp: 1, message: { sender: { user_id: 42 }, recipient: { chat_id: 7, chat_type: "dialog", user_id: 1 }, body: { mid: "m", seq: 1, text: "205/55 R16" } } };
    expect(maxIncoming(u)).toEqual({ userId: 42, text: "205/55 R16" });
  });
  it("старт бота → приветствие", () => {
    expect(maxIncoming({ update_type: "bot_started", chat_id: 1, user: { user_id: 5, name: "И" } })).toEqual({ userId: 5, text: "/start" });
  });
  it("группы, каналы, без текста и мусор — игнор", () => {
    expect(maxIncoming({ update_type: "message_created", message: { sender: { user_id: 1 }, recipient: { chat_type: "chat" }, body: { text: "x" } } })).toBeNull();
    expect(maxIncoming({ update_type: "message_created", message: { sender: { user_id: 1 }, recipient: { chat_type: "dialog" }, body: {} } })).toBeNull();
    expect(maxIncoming({ update_type: "message_removed" })).toBeNull();
    expect(maxIncoming(null)).toBeNull();
    expect(maxIncoming("x")).toBeNull();
  });
});

describe("бот Макс: исходящее сообщение", () => {
  it("кнопки-ссылки по одной в ряд, текст обрезан до 4000", () => {
    const b = maxMessage({ text: "а".repeat(5000), buttons: [{ text: "Каталог", url: "https://shinteka.ru/shiny/" }] });
    expect(b.text).toHaveLength(4000);
    expect(b.attachments).toEqual([{ type: "inline_keyboard", payload: { buttons: [[{ type: "link", text: "Каталог", url: "https://shinteka.ru/shiny/" }]] } }]);
  });
  it("без кнопок — без вложений", () => {
    expect(maxMessage({ text: "ok", buttons: [] })).not.toHaveProperty("attachments");
  });
});
