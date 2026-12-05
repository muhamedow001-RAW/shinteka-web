import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { smsPhone } from "@/lib/sms";

describe("SMS: номер", () => {
  it("российские мобильные в формат 79…", () => {
    expect(smsPhone("+7 (981) 173-66-25")).toBe("79811736625");
    expect(smsPhone("89811736625")).toBe("79811736625");
    expect(smsPhone("9811736625")).toBe("79811736625");
    expect(smsPhone("+7 (812) 123-45-67")).toBeNull();
    expect(smsPhone("123")).toBeNull();
  });
});
