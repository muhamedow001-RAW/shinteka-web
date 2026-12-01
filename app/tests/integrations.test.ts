import { describe, expect, it } from "vitest";
import { callScriptOk, normalizeIntegrations } from "@/lib/integrations";

describe("интеграции", () => {
  it("правильные ID проходят, пустое — выключено", () => {
    const { data, errors } = normalizeIntegrations({ metrikaId: " 12345678 ", ga4Id: "g-abc123xyz", vkPixelId: "3456789", webvisor: "on", yandexVerification: "a1b2c3d4e5f6", callProvider: "calltouch", callScriptUrl: "https://mod.calltouch.ru/init.js?id=abc" });
    expect(errors).toEqual({});
    expect(data.metrikaId).toBe("12345678");
    expect(data.ga4Id).toBe("G-ABC123XYZ");
    expect(data.webvisor).toBe(true);
    expect(normalizeIntegrations({}).errors).toEqual({});
    expect(normalizeIntegrations({}).data.webvisor).toBe(false);
  });

  it("мусор и попытки вставить код — ошибки", () => {
    const { errors } = normalizeIntegrations({ metrikaId: "123\");alert(1)//", ga4Id: "UA-1234", vkPixelId: "abc", yandexVerification: '<meta name="x">', googleVerification: "x" });
    expect(Object.keys(errors).sort()).toEqual(["ga4Id", "googleVerification", "metrikaId", "vkPixelId", "yandexVerification"]);
  });

  it("скрипт колтрекинга — только https и только домен выбранного сервиса", () => {
    expect(callScriptOk("calltouch", "https://mod.calltouch.ru/init.js?id=1")).toBe(true);
    expect(callScriptOk("uis", "https://app.comagic.ru/static/cs.min.js")).toBe(true);
    expect(callScriptOk("calltouch", "http://mod.calltouch.ru/init.js")).toBe(false);
    expect(callScriptOk("calltouch", "https://calltouch.ru.evil.com/x.js")).toBe(false);
    expect(callScriptOk("calltouch", "https://evilcalltouch.ru/x.js")).toBe(false);
    expect(callScriptOk("calltouch", "https://user:pw@mod.calltouch.ru/x.js")).toBe(false);
    expect(callScriptOk("nope", "https://mod.calltouch.ru/x.js")).toBe(false);
    expect(normalizeIntegrations({ callScriptUrl: "https://mod.calltouch.ru/x.js" }).errors.callProvider).toBeTruthy();
  });
});
