#!/usr/bin/env node
// Технический SEO-аудит сайта: обходит sitemap + внутренние ссылки и проверяет каждую страницу.
// Запуск: node tools/seo-audit.mjs [http://127.0.0.1:3000] [--max 2000] [--json out.json]
// Сайт должен быть собран боевой сборкой (next build && next start), NEXT_PUBLIC_SITE_URL — боевой домен.
// Выход с кодом 1, если есть ошибки (не предупреждения).

const args = process.argv.slice(2);
const BASE = (args.find((a) => /^https?:\/\//.test(a)) ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const MAX = Number(args[args.indexOf("--max") + 1]) || 3000;
const JSON_OUT = args.includes("--json") ? args[args.indexOf("--json") + 1] : "";
const PROD = "https://shinteka.ru";

const issues = []; // { level: "error"|"warn", page, rule, detail }
const add = (level, page, rule, detail = "") => issues.push({ level, page, rule, detail });

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
const strip = (s) => decode(s.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i")); return m ? decode(m[1]) : null; };

async function get(path, opts = {}) {
  const r = await fetch(BASE + path, { redirect: "manual", headers: { "user-agent": opts.ua ?? "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" } });
  return { status: r.status, location: r.headers.get("location"), type: r.headers.get("content-type") ?? "", headers: r.headers, text: await r.text() };
}

// ---------- robots.txt ----------
const robots = await get("/robots.txt");
if (robots.status !== 200) add("error", "/robots.txt", "robots.txt недоступен", String(robots.status));
const disallow = [...robots.text.matchAll(/^Disallow:\s*(\S+)/gim)].map((m) => m[1]);
if (disallow.includes("/")) add("error", "/robots.txt", "Disallow: / — сайт закрыт");
const sitemapsInRobots = [...robots.text.matchAll(/^Sitemap:\s*(\S+)/gim)].map((m) => m[1]);
if (!sitemapsInRobots.length) add("error", "/robots.txt", "нет Sitemap");
for (const s of sitemapsInRobots) if (!s.startsWith(PROD)) add("error", "/robots.txt", "Sitemap не на боевом домене", s);
const blocked = (path) => disallow.some((d) => {
  const re = new RegExp("^" + d.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*"));
  return re.test(path);
});

// ---------- sitemap ----------
const sitemapUrls = new Set();
for (const s of sitemapsInRobots) {
  const path = s.replace(PROD, "");
  const r = await get(path);
  if (r.status !== 200 || !/xml/.test(r.type)) { add("error", path, "sitemap недоступен или не XML", `${r.status} ${r.type}`); continue; }
  const locs = [...r.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (!locs.length) add("warn", path, "пустой sitemap");
  // общий список карт: сами карты тоже перечислены в robots.txt и проверяются отдельно
  if (r.text.includes("<sitemapindex")) { for (const l of locs) if (!sitemapsInRobots.includes(l)) add("error", path, "карта из общего списка не указана в robots.txt", l); continue; }
  for (const l of locs) {
    if (!l.startsWith(PROD)) { add("error", path, "URL в sitemap не на боевом домене", l); continue; }
    sitemapUrls.add(l.replace(PROD, ""));
  }
}

// ---------- обход ----------
const queue = ["/", ...sitemapUrls];
const seen = new Set();
const pages = new Map(); // path → info
const linkSources = new Map(); // path → откуда ссылаются
const titles = new Map(), descs = new Map();

// Несколько страниц сразу (AUDIT_JOBS, по умолчанию 6); разбор страницы синхронный, поэтому общие Map не портятся
let loading = 0;
async function worker() {
 while (seen.size < MAX) {
  const path = queue.shift();
  if (path === undefined) {
    if (!loading) return;
    await new Promise((ok) => setTimeout(ok, 10));
    continue;
  }
  if (seen.has(path)) continue;
  seen.add(path);
  let r;
  loading++;
  try { r = await get(path); } catch (e) { add("error", path, "не открылась", String(e)); continue; } finally { loading--; }
  const from = linkSources.get(path) ?? "sitemap";
  if (r.status >= 300 && r.status < 400) {
    if (sitemapUrls.has(path)) add("error", path, "редирект в sitemap", `${r.status} → ${r.location}`);
    else add("warn", path, "внутренняя ссылка ведёт на редирект", `${r.status} → ${r.location} (ссылка с ${from})`);
    const loc = r.location?.startsWith("http") ? new URL(r.location).pathname : r.location;
    if (loc && !seen.has(loc)) queue.push(loc);
    continue;
  }
  if (r.status === 404) { add("error", path, "битая внутренняя ссылка (404)", `ссылка с ${from}`); continue; }
  if (r.status !== 200) { add("error", path, `статус ${r.status}`, `ссылка с ${from}`); continue; }
  if (!/text\/html/.test(r.type)) continue;
  const h = r.text;
  const head = h.split(/<\/head>/i)[0];
  const body = h.slice(head.length);
  const info = { path };
  pages.set(path, info);

  // noindex
  const robotsMeta = [...head.matchAll(/<meta[^>]+name="robots"[^>]*>/gi)].map((m) => attr(m[0], "content") ?? "").join(",");
  const xRobots = r.headers.get("x-robots-tag") ?? "";
  info.noindex = /noindex/i.test(robotsMeta + xRobots);
  if (info.noindex && sitemapUrls.has(path)) add("error", path, "noindex, но страница в sitemap");
  if (blocked(path) && sitemapUrls.has(path)) add("error", path, "закрыта в robots.txt, но в sitemap");

  // canonical
  const canonTags = [...head.matchAll(/<link[^>]+rel="canonical"[^>]*>/gi)].map((m) => attr(m[0], "href"));
  if (!info.noindex) {
    if (canonTags.length !== 1) add("error", path, `canonical: ${canonTags.length} шт.`);
    const c = canonTags[0] ?? "";
    if (c && !c.startsWith(PROD)) add("error", path, "canonical не на боевом домене (утечка dev/localhost)", c);
    if (c && c.replace(PROD, "") !== path && sitemapUrls.has(path)) add("error", path, "canonical ≠ URL из sitemap", c);
  }
  if (/localhost|127\.0\.0\.1/.test(head)) add("error", path, "localhost в <head>");

  // title / description
  const title = strip(head.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const desc = attr(head.match(/<meta[^>]+name="description"[^>]*>/i)?.[0] ?? "", "content") ?? "";
  if (!info.noindex) {
    if (!title) add("error", path, "нет title");
    else if (title.length > 70) add("warn", path, `title длинный: ${title.length}`, title);
    else if (title.length < 20) add("warn", path, `title короткий: ${title.length}`, title);
    if (!desc) add("error", path, "нет meta description");
    else if (desc.length < 70 || desc.length > 170) add("warn", path, `description ${desc.length} знаков`, desc);
    if (title) titles.set(title, [...(titles.get(title) ?? []), path]);
    if (desc) descs.set(desc, [...(descs.get(desc) ?? []), path]);
  }

  // OG / превью в соцсетях
  const og = (p) => attr(head.match(new RegExp(`<meta[^>]+property="og:${p}"[^>]*>`, "i"))?.[0] ?? "", "content");
  if (!info.noindex) {
    for (const p of ["title", "description", "url", "image"]) if (!og(p)) add(p === "image" ? "error" : "warn", path, `нет og:${p}`);
    const ogImg = og("image");
    if (ogImg && !ogImg.startsWith(PROD)) add("error", path, "og:image не на боевом домене", ogImg);
    if (!head.match(/name="twitter:card"/i)) add("warn", path, "нет twitter:card");
  }

  // заголовки
  const hs = [...body.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ lv: +m[1], text: strip(m[2]) }));
  const h1 = hs.filter((x) => x.lv === 1);
  if (h1.length !== 1) add("error", path, `H1: ${h1.length} шт.`, h1.map((x) => x.text).join(" | "));
  if (hs.some((x) => !x.text)) add("warn", path, "пустой заголовок");
  let prev = 0;
  for (const x of hs) {
    if (prev && x.lv > prev + 1) { add("warn", path, `пропуск уровня: h${prev} → h${x.lv}`, x.text.slice(0, 60)); }
    prev = x.lv;
  }
  if (hs.length && hs[0].lv !== 1) add("warn", path, `первый заголовок h${hs[0].lv}, не h1`, hs[0].text.slice(0, 60));

  // картинки
  for (const m of body.matchAll(/<img\b[^>]*>/gi)) {
    const alt = attr(m[0], "alt");
    if (alt === null) add("error", path, "img без alt", attr(m[0], "src") ?? "");
  }
  for (const m of body.matchAll(/<svg\b[^>]*>/gi)) {
    // декоративные svg должны быть aria-hidden, смысловые — с role="img" и подписью
    if (!/aria-hidden|role="img"|aria-label/.test(m[0])) info.svgNoA11y = (info.svgNoA11y ?? 0) + 1;
  }

  // микроразметка
  const ld = [...h.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  info.ld = [];
  for (const m of ld) {
    try {
      const j = JSON.parse(m[1]);
      for (const x of Array.isArray(j) ? j : j["@graph"] ?? [j]) info.ld.push(x["@type"]);
      if (/localhost|127\.0\.0\.1/.test(m[1])) add("error", path, "localhost в JSON-LD");
    } catch (e) { add("error", path, "JSON-LD не парсится", String(e).slice(0, 80)); }
  }
  if (!info.ld.length && !info.noindex) add("warn", path, "нет микроразметки JSON-LD");

  // CSR / хэш-роутинг: контент должен быть в HTML сервера
  const textLen = strip(body.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "")).length;
  if (textLen < 300 && !info.noindex) add("error", path, "мало текста в HTML (CSR?)", `${textLen} знаков`);
  const visible = body.replace(/<script[\s\S]*?<\/script>/gi, "");
  if (/<title>[^<]*(404|Страница не найдена)/i.test(head) || /Такой страницы нет/.test(visible)) add("error", path, "soft 404: текст «не найдено» при статусе 200");

  // ссылки
  for (const m of body.matchAll(/<a\b[^>]*>/gi)) {
    const href = attr(m[0], "href");
    if (!href) { add("warn", path, "a без href"); continue; }
    if (/^#!|^\/#\//.test(href)) add("error", path, "хэш-роутинг в ссылке", href);
    if (/^(mailto|tel|javascript):/.test(href) || href.startsWith("#")) continue;
    let u;
    try { u = new URL(href, PROD + path); } catch { add("error", path, "кривая ссылка", href); continue; }
    if (u.origin === "http://localhost:3000" || /localhost|127\.0\.0\.1/.test(u.host)) { add("error", path, "ссылка на localhost", href); continue; }
    if (u.origin !== PROD) continue;
    const p = u.pathname;
    if (!p.endsWith("/") && !/\.[a-z0-9]+$/i.test(p)) add("warn", path, "ссылка без завершающего /", href);
    if (u.search && !blocked(p + u.search)) {/* параметры фильтров — ок */}
    if (blocked(p)) continue;
    if (p !== path && !linkSources.has(p)) linkSources.set(p, path);
    if (!seen.has(p) && !queue.includes(p)) queue.push(p);
  }
 }
}
await Promise.all(Array.from({ length: Math.max(1, Number(process.env.AUDIT_JOBS) || 6) }, worker));

// дубли
for (const [t, ps] of titles) if (ps.length > 1) add("warn", ps[0], `одинаковый title у ${ps.length} стр.`, `${t} → ${ps.slice(0, 5).join(", ")}`);
for (const [d, ps] of descs) if (ps.length > 1) add("warn", ps[0], `одинаковый description у ${ps.length} стр.`, ps.slice(0, 5).join(", "));

// страницы-сироты: в sitemap, но ни одной внутренней ссылки
for (const p of sitemapUrls) if (!linkSources.has(p) && p !== "/") add("warn", p, "нет внутренних ссылок (сирота, только sitemap)");

// soft 404: несуществующий адрес обязан отдавать 404
for (const p of ["/net-takoy-stranicy-xyz/", "/shiny/net-takogo-brenda/", "/shina/net-takoy-shiny/", "/voprosy/net-takogo-voprosa/"]) {
  const r = await get(p);
  if (r.status !== 404) add("error", p, "soft 404: несуществующий адрес отдаёт " + r.status);
}

// ---------- отчёт ----------
const errors = issues.filter((i) => i.level === "error"), warns = issues.filter((i) => i.level === "warn");
const group = (list) => {
  const g = new Map();
  for (const i of list) g.set(i.rule.replace(/\d+/g, "N"), [...(g.get(i.rule.replace(/\d+/g, "N")) ?? []), i]);
  return [...g].sort((a, b) => b[1].length - a[1].length);
};
console.log(`Проверено страниц: ${pages.size} (в sitemap ${sitemapUrls.size}), ошибок ${errors.length}, предупреждений ${warns.length}`);
console.log(`Микроразметка: ${[...new Set([...pages.values()].flatMap((p) => p.ld ?? []))].join(", ")}`);
for (const [title, list] of [["ОШИБКИ", group(errors)], ["ПРЕДУПРЕЖДЕНИЯ", group(warns)]]) {
  console.log(`\n== ${title} ==`);
  for (const [rule, items] of list) {
    console.log(`• ${rule} — ${items.length}`);
    for (const i of items.slice(0, 4)) console.log(`    ${i.page}${i.detail ? "  ·  " + i.detail.slice(0, 140) : ""}`);
  }
}
if (JSON_OUT) (await import("node:fs")).writeFileSync(JSON_OUT, JSON.stringify({ pages: pages.size, issues }, null, 2));
process.exit(errors.length ? 1 : 0);
