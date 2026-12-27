import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

/**
 * Перед прогоном чистим app/data-e2e/*.json (заказы, заявки) — тесты стартуют с сидов.
 * Только своя папка тестов (SHINTEKA_DATA_DIR=data-e2e в playwright.config): рабочую app/data не трогаем никогда —
 * раньше здесь стиралась app/data, а с ней правки владельца из админки и копия каталога Tires Sync (урок 07.12).
 */
const KEEP = new Set<string>();

export default function globalSetup() {
  const dir = path.join(__dirname, "..", `data-e2e${process.env.E2E_PART === "2" ? "2" : ""}`);
  if (!existsSync(dir)) return;
  rmSync(path.join(dir, "backups"), { recursive: true, force: true }); // версии настроек от прошлых прогонов
  rmSync(path.join(dir, "texts"), { recursive: true, force: true }); // правки текстов
  for (const f of readdirSync(dir)) {
    if ((f.endsWith(".json") || f.endsWith(".json.tmp")) && !KEEP.has(f)) rmSync(path.join(dir, f), { force: true });
  }
}
