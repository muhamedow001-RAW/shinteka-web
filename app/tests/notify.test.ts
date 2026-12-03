import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { buildNotice, notify, notifyConfigured } = await import("@/lib/notify");

describe("уведомления о заказах и заявках", () => {
  it("в тексте номер, сумма и ссылка в админку — без имени и телефона", () => {
    const t = buildNotice("order", "W123", "14 400 ₽ · Юнона", "https://shinteka.ru/");
    expect(t).toBe("Новый заказ W123 · 14 400 ₽ · Юнона\nhttps://shinteka.ru/admin/zakazy/");
    expect(buildNotice("lead", "P1", "Мастер · СПб", "https://shinteka.ru")).toContain("/admin/partnery/");
  });
  it("без токена бота — молча ничего не отправляет", async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    expect(notifyConfigured()).toBe(false);
    expect(await notify("x")).toBe(false);
  });
});
