import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

/**
 * Перед прогоном чистим app/data/*.json (записи, заказы), чтобы слоты были свободны.
 * Сид точек (points.json) не трогаем — store.ts пересоздаёт его сам, а правки из админки сохраняются.
 */
const KEEP = new Set(["points.json"]);

export default function globalSetup() {
  const dir = path.join(__dirname, "..", "data");
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir)) {
    if ((f.endsWith(".json") || f.endsWith(".json.tmp")) && !KEEP.has(f)) rmSync(path.join(dir, f), { force: true });
  }
}
