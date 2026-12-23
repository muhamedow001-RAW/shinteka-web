import { promises as fs } from "node:fs";

/** Записать файл и дождаться диска: без sync обрыв питания после rename оставляет пустой файл вместо заказов */
export async function writeDurable(file: string, text: string): Promise<void> {
  const h = await fs.open(file, "w");
  try {
    await h.writeFile(text, "utf8");
    await h.sync();
  } finally {
    await h.close();
  }
}
