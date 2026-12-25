import { beforeEach, describe, expect, it, vi } from "vitest";

const hdrs = vi.hoisted(() => ({ ip: "1.1.1.1" }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": `9.9.9.9, ${hdrs.ip}`, "x-real-ip": hdrs.ip }),
}));

import { clean, clientIp, ipKey, normPhone, rateLimit } from "@/lib/security";

describe("normPhone", () => {
  it.each([
    ["+7 (921) 123-45-67", "+79211234567"],
    ["89211234567", "+79211234567"],
    ["79211234567", "+79211234567"],
    ["9211234567", "+79211234567"],
    ["8 812 000-00-01", "+78120000001"],
    ["+7 495 123 45 67", "+74951234567"],
  ])("%s → %s", (raw, out) => {
    expect(normPhone(raw)).toBe(out);
  });
  it.each(["", "abc", "123", "+1 202 555 0100", "19211234567", "0211234567", "2211234567", "+7 921 123 45 678", "921-12-34"])(
    "мусор %j → null",
    (raw) => {
      expect(normPhone(raw)).toBeNull();
    },
  );
});

describe("clean", () => {
  it("обрезает пробелы и длину", () => {
    expect(clean("  Иван  ")).toBe("Иван");
    expect(clean("x".repeat(300))).toHaveLength(200);
    expect(clean("abcdef", 3)).toBe("abc");
  });
  it("заменяет управляющие символы", () => {
    expect(clean("a\u0000b\nc\td\u007fe\u001b")).toBe("a b c d e");
    expect(clean("\r\nИван\r\n")).toBe("Иван");
  });
  it("null/undefined/числа", () => {
    expect(clean(undefined)).toBe("");
    expect(clean(null)).toBe("");
    expect(clean(42)).toBe("42");
  });
});

describe("rateLimit", () => {
  it("без TRUST_PROXY заголовкам с IP не верит (нельзя обойти лимит подменой)", async () => {
    const prev = process.env.TRUST_PROXY;
    delete process.env.TRUST_PROXY;
    hdrs.ip = "7.7.7.7";
    expect(await clientIp()).toBe("direct");
    process.env.TRUST_PROXY = prev;
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T10:00:00Z"));
    return () => vi.useRealTimers();
  });

  it("за доверенным прокси берёт X-Real-IP", async () => {
    hdrs.ip = "5.5.5.5";
    expect(await clientIp()).toBe("5.5.5.5");
  });

  it("пускает limit запросов, затем блокирует до конца окна", async () => {
    hdrs.ip = "2.2.2.2";
    for (let i = 0; i < 3; i++) expect(await rateLimit("t1", 3, 60_000)).toBe(true);
    expect(await rateLimit("t1", 3, 60_000)).toBe(false);
    vi.advanceTimersByTime(59_000);
    expect(await rateLimit("t1", 3, 60_000)).toBe(false);
    vi.advanceTimersByTime(1_001);
    expect(await rateLimit("t1", 3, 60_000)).toBe(true);
  });

  it("корзины и IP независимы", async () => {
    hdrs.ip = "3.3.3.3";
    expect(await rateLimit("t2", 1, 60_000)).toBe(true);
    expect(await rateLimit("t2", 1, 60_000)).toBe(false);
    expect(await rateLimit("t3", 1, 60_000)).toBe(true);
    hdrs.ip = "4.4.4.4";
    expect(await rateLimit("t2", 1, 60_000)).toBe(true);
  });
});

describe("ipKey — IPv6 считаем по сети /64", () => {
  it.each([
    ["5.5.5.5", "5.5.5.5"],
    ["::ffff:5.5.5.5", "5.5.5.5"],
    ["direct", "direct"],
    ["2a02:6b8:1:2:aaaa::1", "2a02:6b8:1:2::/64"],
    ["2A02:06b8:0001:0002:ffff:ffff:ffff:ffff", "2a02:6b8:1:2::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["2001:db8::a:b:c:d", "2001:db8:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
  ])("%s → %s", (ip, key) => expect(ipKey(ip)).toBe(key));

  it("разные адреса одной сети попадают под общий предел", async () => {
    hdrs.ip = "2a02:6b8:1:2::1";
    expect(await rateLimit("v6", 1, 60_000)).toBe(true);
    hdrs.ip = "2a02:6b8:1:2:9999::7";
    expect(await rateLimit("v6", 1, 60_000)).toBe(false);
    hdrs.ip = "2a02:6b8:1:3::1";
    expect(await rateLimit("v6", 1, 60_000)).toBe(true);
  });
});
