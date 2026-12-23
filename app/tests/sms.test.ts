import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { sendSms, smsPhone } from "@/lib/sms";

describe("SMS: номер", () => {
  it("российские мобильные в формат 79…", () => {
    expect(smsPhone("+7 (981) 173-66-25")).toBe("79811736625");
    expect(smsPhone("89811736625")).toBe("79811736625");
    expect(smsPhone("9811736625")).toBe("79811736625");
    expect(smsPhone("+7 (812) 123-45-67")).toBeNull();
    expect(smsPhone("123")).toBeNull();
  });
});

describe("SMS: дневной предел", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it("после предела сообщения не уходят — баланс не сжечь поддельными заказами", async () => {
    vi.stubEnv("SMS_RU_API_ID", "k");
    vi.stubEnv("SMS_DAILY_MAX", "3");
    const send = vi.fn(async () => new Response(JSON.stringify({ status: "OK", sms: { "79811736625": { status: "OK" } } })));
    vi.stubGlobal("fetch", send);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = [];
    for (let i = 0; i < 5; i++) r.push(await sendSms("+79811736625", "x"));
    expect(r).toEqual([true, true, true, false, false]);
    expect(send).toHaveBeenCalledTimes(3);
  });
});
