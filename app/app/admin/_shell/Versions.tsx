import { listBackups, readBackup, type BackupFile } from "@/lib/store";
import { promises as fs } from "fs";
import path from "path";
import RestoreButton from "./RestoreButton";

/** Сколько значений отличается между двумя JSON (по листьям) — чтобы было понятно, что вернёт откат */
export function diffCount(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return 1;
  if (Array.isArray(a) !== Array.isArray(b)) return 1;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let n = 0;
  for (const k of keys) n += diffCount((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]);
  return n;
}

const msk = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const word = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? "значение" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "значения" : "значений");

/** Блок «Версии»: последние сохранения файла настроек и откат к любой из них */
export default async function Versions({ file, title = "Версии" }: { file: BackupFile; title?: string }) {
  const list = await listBackups(file);
  let cur: unknown = null;
  try {
    cur = JSON.parse(await fs.readFile(path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data", file), "utf8"));
  } catch {
    // нет файла — сравнивать не с чем
  }
  const rows = await Promise.all(list.map(async (v) => ({ ...v, diff: diffCount(cur, await readBackup(file, v.id)) })));
  return (
    <details className="panel adm-versions">
      <summary>
        <b>{title}</b> <span className="small muted">— {rows.length ? `${rows.length} сохранённых до последней правки, можно вернуть любую` : "появятся после первого сохранения"}</span>
      </summary>
      {rows.length > 0 && (
        <table className="t">
          <thead>
            <tr><th>Версия до сохранения</th><th>Отличие от текущей</th><th /></tr>
          </thead>
          <tbody>
            {rows.map((v) => (
              <tr key={v.id}>
                <td>{msk(v.at)} МСК</td>
                <td>{v.diff ? `${v.diff} ${word(v.diff)}` : <span className="muted">как сейчас</span>}</td>
                <td><RestoreButton file={file} id={v.id} label={msk(v.at)} disabled={!v.diff} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}
