#!/usr/bin/env node
/**
 * ui-lint — проверка вёрстки витрины на признаки «шаблонного/машинного» интерфейса и на ошибки доступности.
 * Свой код. Правила — выжимка из открытых наборов hallmark (Nutlope, MIT) и unslop (heydamir, CC BY 4.0),
 * отобрано то, что подходит магазину шин; подробности и причины — .claude/skills/ui-quality/SKILL.md (закрытый репозиторий).
 *
 * Запуск: node tools/ui-lint.mjs [папка app]   (по умолчанию web/app)
 * ОШИБКА — исправить до выкладки (код выхода 1). ЗАМЕЧАНИЕ — посмотреть, не блокирует.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, "..", "app"));
const SKIP_DIRS = new Set(["node_modules", ".next", ".next-e2e", "data", "data-e2e", "content", "public", "tests", "e2e", "scripts"]);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name) || e.name.startsWith(".")) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(css|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = walk(root);
const findings = [];
const add = (level, file, line, rule, text) => findings.push({ level, file: path.relative(root, file).replaceAll("\\", "/"), line, rule, text });
const lineOf = (src, idx) => src.slice(0, idx).split("\n").length;

/** CSS: разбираем на правила «селектор { тело }» (вложенные @media — по внутренним правилам) */
function cssRules(src) {
  const rules = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(src))) rules.push({ sel: m[1].trim(), body: m[2], idx: m.index + (m[1].length - m[1].trimStart().length) });
  return rules;
}

const globalsCss = files.find((f) => f.endsWith(path.join("app", "globals.css")));
const hasGlobalReducedMotion = !!globalsCss && /prefers-reduced-motion:\s*reduce[\s\S]*transition-duration/.test(fs.readFileSync(globalsCss, "utf8"));

const HUE_PURPLE = /(violet|purple|indigo|fuchsia|magenta|#(?:8b5cf6|7c3aed|6d28d9|a855f7|9333ea|6366f1|4f46e5|ec4899|d946ef))/i;
// ✓ ✔ ✕ ✗ — типографские знаки, не эмодзи; их не считаем
const EMOJI = /(?![\u2713\u2714\u2715\u2717])[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
// слова-пустышки: обещают, но ничего не сообщают (и часто нарушают 38-ФЗ «лучший», «№ 1» без подтверждения)
const HYPE = /(?<![а-яё])(лучш(?:ий|ая|ее|ие|их)|идеальн[а-яё]*|уникальн[а-яё]*|революц[а-яё]*|непревзойд[а-яё]*|инновацион[а-яё]*|премиальн[а-яё]*|самы[йе] низк[а-яё]*|seamless|supercharge|unlock|next-generation|world-class)(?![а-яё])/i;
const STOCK_LINK = />\s*(Подробнее|Узнать больше|Читать далее|Learn more|Get started)\s*</;

let arrows = 0, dots = 0;

for (const f of files) {
  const src = fs.readFileSync(f, "utf8");
  const admin = /[\\/]admin[\\/]/.test(f);

  if (f.endsWith(".css")) {
    for (const r of cssRules(src)) {
      const ln = lineOf(src, r.idx);
      const b = r.body;
      if (/ui-lint:\s*ok/.test(b)) continue; // осознанное исключение с причиной в комментарии правила
      if (/transition:\s*all\b/.test(b)) add("ОШИБКА", f, ln, "transition-all", `${r.sel}: «transition: all» — перечислить свойства (transform, opacity, цвет)`);
      if (/transition:[^;]*\b(width|height|top|left)\b/.test(b)) add("ОШИБКА", f, ln, "animate-layout", `${r.sel}: анимация width/height/top/left — дёргает раскладку, нужен transform`);
      if (/(?<![-\w])width:\s*100vw/.test(b) || /max-width:\s*100vw/.test(b)) add("ОШИБКА", f, ln, "100vw", `${r.sel}: 100vw даёт горизонтальную прокрутку там, где есть полоса прокрутки — 100%`);
      if (/(?<![-\w])(min-)?height:\s*\d+vh/.test(b)) add("ОШИБКА", f, ln, "vh", `${r.sel}: высота в vh прыгает на телефоне из-за адресной строки — dvh/svh`);
      if (/text-transform:\s*uppercase/.test(b) && !/\.logo/.test(r.sel)) add("ОШИБКА", f, ln, "caps-label", `${r.sel}: мелкие подписи КАПСОМ с разрядкой — признак шаблона; обычный регистр, без разрядки`);
      if (/(outline:\s*(0|none))/.test(b) && /:focus(?!-within)/.test(r.sel) && !/box-shadow|border-color/.test(b) && !src.includes(":focus-within")) add("ОШИБКА", f, ln, "focus-lost", `${r.sel}: фокус убран и ничем не заменён — с клавиатуры не видно, где курсор`);
      if (/(linear|radial|conic)-gradient\([^)]*/.test(b) && HUE_PURPLE.test(b)) add("ОШИБКА", f, ln, "purple-gradient", `${r.sel}: фиолетово-синий градиент — «ИИ-шаблон», не наш бренд`);
      if (/background-clip:\s*text/.test(b)) add("ОШИБКА", f, ln, "gradient-text", `${r.sel}: текст градиентом — сплошной цвет`);
      if (!/box-shadow:[^;]*inset/.test(b) && /box-shadow:[^;]*\b0 0 \d+px[^;]*(rgba\((?!0,\s*0,\s*0|15,\s*23|31,\s*41)|#(?!000|fff))/i.test(b) && !admin && !/focus/.test(r.sel)) add("ЗАМЕЧАНИЕ", f, ln, "glow", `${r.sel}: цветное свечение без смещения — глубина тенью со смещением или ступенью фона`);
      if (/(animation:|transition:[^;]*transform)/.test(b) && !hasGlobalReducedMotion) add("ОШИБКА", f, ln, "reduced-motion", `${r.sel}: движение без запасного варианта для «уменьшить движение» (нет общего блока в globals.css)`);
    }
  } else {
    const lines = src.split("\n");
    lines.forEach((l, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(l)) return; // комментарии
      if (EMOJI.test(l.replace(/["'`][^"'`]*\\u\{?[0-9a-f]+[^"'`]*["'`]/gi, ""))) add(admin ? "ЗАМЕЧАНИЕ" : "ОШИБКА", f, i + 1, "emoji", `эмодзи вместо значка: ${l.trim().slice(0, 90)}`);
      if (!admin && HYPE.test(l) && !/className=|import |href=/.test(l.replace(/>[^<]*</g, ""))) add("ЗАМЕЧАНИЕ", f, i + 1, "hype", `слово-обещание (проверить: факт ли это, нет ли нарушения 38-ФЗ): ${l.trim().slice(0, 90)}`);
      if (!admin && STOCK_LINK.test(l)) add("ЗАМЕЧАНИЕ", f, i + 1, "stock-link", `безликая ссылка — назвать, куда она ведёт: ${l.trim().slice(0, 90)}`);
      if (/<img\b(?![^>]*\balt=)/.test(l)) add("ОШИБКА", f, i + 1, "img-alt", "картинка без alt");
      if (!admin) {
        arrows += (l.match(/\s→\s*</g) ?? []).length + (l.match(/ →["`]/g) ?? []).length;
        dots += (l.match(/ · /g) ?? []).length;
      }
    });
  }
}

const errors = findings.filter((x) => x.level === "ОШИБКА");
for (const x of findings) console.log(`${x.level.padEnd(9)} ${x.file}:${x.line}  [${x.rule}] ${x.text}`);
console.log(`\nСтрелки «… →» в подписях витрины: ${arrows}; разделители « · »: ${dots} — допустимо, но не в каждой ссылке и не цепочкой из трёх.`);
console.log(`Файлов: ${files.length}. Ошибок: ${errors.length}, замечаний: ${findings.length - errors.length}.`);
process.exit(errors.length ? 1 : 0);
