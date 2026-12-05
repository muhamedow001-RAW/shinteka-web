// Растровые картинки бренда: превью для соцсетей (og:image 1200×630), иконки, favicon.ico, PNG-логотип для разметки.
// Запуск из web/app: node scripts/brand-images.mjs   (нужен Playwright: npx playwright install chromium)
import { chromium } from "@playwright/test";
import { readFileSync, rmSync, writeFileSync } from "node:fs";

const sh = (c = "#F2B705") => `<svg viewBox="0 0 62 66" fill="${c}" style="width:100%;height:100%"><polygon points="0,5 13,0 13,66 0,66"/><polygon points="24.5,0 37.5,5 37.5,66 24.5,66"/><polygon points="49,5 62,0 62,66 49,66"/><rect x="0" y="55" width="62" height="11"/></svg>`;
const font = "font-family:'Golos Text','Segoe UI',Arial,sans-serif";

const og = `<html><body style="margin:0"><div style="width:1200px;height:630px;${font};background:radial-gradient(700px 400px at 85% 0%,#3a4754,transparent 70%),linear-gradient(160deg,#243039,#121920);color:#fff;display:flex;flex-direction:column;justify-content:space-between;padding:72px 80px;box-sizing:border-box">
<div style="display:flex;align-items:center;gap:22px"><div style="width:84px;height:84px;background:#1F2933;border:2px solid #3a4754;border-radius:18px;display:flex;align-items:center;justify-content:center"><div style="width:50px;height:54px">${sh()}</div></div><div style="font-size:64px;font-weight:700">Шинтека</div></div>
<div><div style="font-size:62px;font-weight:700;line-height:1.1">Шины и шиномонтаж<br>в Санкт-Петербурге</div>
<div style="font-size:30px;color:#cbd2d9;margin-top:22px">Монтаж в день получения · Оплата при получении · Доставка по СПб и ЛО</div></div>
<div style="display:flex;gap:14px;font-size:26px;align-items:center">${["Юнона", "Руставели", "Янино"].map((x) => `<span style="background:#F2B705;color:#1F2933;font-weight:700;border-radius:10px;padding:8px 18px">${x}</span>`).join("")}<span style="margin-left:auto;color:#F2B705;font-weight:700">shinteka.ru</span></div>
</div></body></html>`;

const icon = (px, rx) => `<html><body style="margin:0;background:transparent"><div style="width:${px}px;height:${px}px;background:#1F2933;border-radius:${rx}px;display:flex;align-items:center;justify-content:center"><div style="width:${px * 0.56}px;height:${px * 0.6}px">${sh()}</div></div></body></html>`;

const b = await chromium.launch();
const shot = async (html, w, h, out, transparent = false) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.setContent(html);
  await p.waitForTimeout(150);
  await p.screenshot({ path: out, omitBackground: transparent, type: "png" });
  await p.close();
};
await shot(og, 1200, 630, "app/opengraph-image.png");
await shot(icon(180, 36), 180, 180, "app/apple-icon.png", true);
await shot(icon(512, 96), 512, 512, "public/brand/logo-512.png", true);
await shot(icon(32, 6), 32, 32, "_fav32.png", true);
await shot(icon(48, 9), 48, 48, "_fav48.png", true);
await b.close();

// favicon.ico с PNG внутри (32 и 48 px) — его берут браузеры и Яндекс
const files = ["_fav32.png", "_fav48.png"], sizes = [32, 48];
const imgs = files.map((f) => readFileSync(f));
const head = Buffer.alloc(6);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(imgs.length, 4);
let off = 6 + 16 * imgs.length;
const dir = imgs.map((im, i) => {
  const d = Buffer.alloc(16);
  d[0] = sizes[i]; d[1] = sizes[i];
  d.writeUInt16LE(1, 4); d.writeUInt16LE(32, 6);
  d.writeUInt32LE(im.length, 8); d.writeUInt32LE(off, 12);
  off += im.length;
  return d;
});
writeFileSync("app/favicon.ico", Buffer.concat([head, ...dir, ...imgs]));
for (const f of files) rmSync(f);
console.log("готово: app/opengraph-image.png, app/apple-icon.png, app/favicon.ico, public/brand/logo-512.png");
