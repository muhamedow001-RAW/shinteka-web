// Проверка, что все .json в папках читаются: node check-json.mjs <папка>… (backup.sh, restore.sh)
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

let bad = 0;
let n = 0;
const count = {};
for (const dir of process.argv.slice(2))
  for (const e of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!e.isFile() || !e.name.endsWith(".json")) continue;
    const file = path.join(e.parentPath, e.name);
    try {
      const v = JSON.parse(readFileSync(file, "utf8"));
      if (["orders.json", "callbacks.json", "partners.json", "articles.json"].includes(e.name) && e.parentPath === dir) {
        if (!Array.isArray(v)) throw new Error("ожидался список");
        count[e.name] = v.length;
      }
      n++;
    } catch (err) {
      bad++;
      console.error(`  ✗ ${file}: ${err.message}`);
    }
  }
const names = { "orders.json": "заказов", "callbacks.json": "заявок на звонок", "partners.json": "заявок партнёров", "articles.json": "статей" };
console.log(`  файлов JSON: ${n}${Object.entries(count).map(([k, v]) => `, ${names[k]}: ${v}`).join("")}`);
if (!n) console.error("  ✗ ни одного файла JSON");
process.exit(bad || !n ? 1 : 0);
