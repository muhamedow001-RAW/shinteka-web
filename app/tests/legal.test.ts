import { describe, expect, it } from "vitest";
import { legalReady, normalizeLegal } from "@/lib/legal";

describe("реквизиты оператора (152-ФЗ)", () => {
  it("чистит и проверяет ИНН, ОГРН, почту", () => {
    const { data, errors } = normalizeLegal({ operator: "  ИП Иванов  Иван ", inn: "7801 234 567 89", ogrn: "123", email: "Info@Shinteka.RU", address: "СПб" });
    expect(data.operator).toBe("ИП Иванов Иван");
    expect(data.inn).toBe("780123456789");
    expect(errors.inn).toBeUndefined();
    expect(errors.ogrn).toBeTruthy();
    expect(data.email).toBe("info@shinteka.ru");
    expect(normalizeLegal({ email: "не почта" }).errors.email).toBeTruthy();
    expect(normalizeLegal({ inn: "12345" }).errors.inn).toBeTruthy();
  });
  it("документы полные только с оператором, ИНН и почтой", () => {
    expect(legalReady(normalizeLegal({ operator: "ООО «Ш»", inn: "7801234567" }).data)).toBe(false);
    expect(legalReady(normalizeLegal({ operator: "ООО «Ш»", inn: "7801234567", email: "a@b.ru" }).data)).toBe(true);
  });
});
