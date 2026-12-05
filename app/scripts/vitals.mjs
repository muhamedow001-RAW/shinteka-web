// Core Web Vitals в лаборатории: телефон 375×812, процессор ×4 медленнее, сеть «быстрый 3G/медленный 4G».
// Запуск из web/app: node scripts/vitals.mjs http://127.0.0.1:3200
// Пороги Google (хорошо): LCP ≤ 2,5 с, CLS ≤ 0,1, INP ≤ 200 мс (в лаборатории вместо INP — TBT ≤ 200 мс).
import { chromium, devices } from "@playwright/test";

const BASE = process.argv[2] ?? "http://127.0.0.1:3200";
const PAGES = ["/", "/shiny/", "/shiny/zimnie/205-55-r16/", "/shina/cordiant-snow-cross-2-205-55-r16-94t-d1024/", "/shinomontazh/ceny/", "/voprosy/pochemu-vibriruet-rul/", "/sovety/kalkulyator-shin/", "/tochki/", "/brendy/", "/shiny/ikon/"];

const b = await chromium.launch();
const rows = [];
for (const path of PAGES) {
  const ctx = await b.newContext({ ...devices["iPhone 13"], viewport: { width: 375, height: 812 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  let bytes = 0, js = 0;
  page.on("response", async (r) => {
    const len = Number(r.headers()["content-length"] ?? 0) || (await r.body().catch(() => Buffer.alloc(0))).length;
    bytes += len;
    if (/javascript/.test(r.headers()["content-type"] ?? "")) js += len;
  });
  await page.addInitScript(() => {
    window.__v = { lcp: 0, cls: 0, tbt: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__v.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.tbt += Math.max(0, e.duration - 50); }).observe({ type: "longtask", buffered: true });
  });
  const t0 = Date.now();
  await page.goto(BASE + path, { waitUntil: "load", timeout: 120000 });
  await page.waitForTimeout(2500);
  const v = await page.evaluate(() => ({ ...window.__v, fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0, overflow: document.documentElement.scrollWidth - window.innerWidth, imgsNoSize: [...document.images].filter((i) => !i.getAttribute("width") && !i.style.width && !i.closest("[style*=aspect]")).length }));
  rows.push({ path, LCP: (v.lcp / 1000).toFixed(2) + " с", FCP: (v.fcp / 1000).toFixed(2) + " с", CLS: v.cls.toFixed(3), TBT: Math.round(v.tbt) + " мс", "вес": Math.round(bytes / 1024) + " КБ", JS: Math.round(js / 1024) + " КБ", "гориз. прокрутка": v.overflow > 0 ? v.overflow + " px" : "нет", load: ((Date.now() - t0) / 1000).toFixed(1) + " с" });
  await ctx.close();
}
await b.close();
console.table(rows);
