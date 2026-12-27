"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { clean } from "@/lib/security";
import { getPrices, saveCheckedPrices, savePrices } from "@/lib/store";
import { staleArticlePrices } from "@/lib/stale-prices";
import type { Prices } from "@/lib/prices";

export type PriceState = { ok: boolean; message: string };

const num = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n) : NaN;
};

/** Сохранение прайса: структура (таблицы, колонки, операции) — как есть, меняются только цифры и списки */
export async function savePriceList(_: PriceState, fd: FormData): Promise<PriceState> {
  await requireAdmin();
  const cur = await getPrices();
  const bad: string[] = [];
  const n = (key: string) => {
    const v = num(fd.get(key));
    if (Number.isNaN(v)) bad.push(key);
    return v;
  };
  const next: Prices = {
    ...cur,
    mount: cur.mount.map((t, ti) => ({
      ...t,
      rows: t.rows.map((r, ri) => ({ ...r, cells: r.cells.map((_, ci) => n(`m${ti}_r${ri}_c${ci}`)) })),
      total1: t.total1.map((_, ci) => n(`m${ti}_t_c${ci}`)),
    })),
    mtPct: n("mtPct"),
    rimsCast: { ...cur.rimsCast, from: cur.rimsCast.from.map((_, i) => n(`rim_${i}`)) },
    rimsSteelFrom: n("rimSteel"),
    storage: { ...cur.storage, noRims: cur.storage.noRims.map((_, i) => n(`st_no_${i}`)), withRims: cur.storage.withRims.map((_, i) => n(`st_with_${i}`)) },
    extras: String(fd.get("extras") ?? "").split("\n").map((l) => l.split("|")).filter((p) => p.length === 2 && p[0].trim() && p[1].trim())
      .slice(0, 100).map(([name, price]) => ({ name: clean(name, 120), price: clean(price, 30) })),
    footnote: clean(String(fd.get("footnote") ?? ""), 300),
  };
  if (bad.length) return { ok: false, message: `Проверьте числа (${bad.length} полей): только цифры, без «₽»` };
  await savePrices(next);
  revalidatePath("/", "layout");
  const stale = new Set((await staleArticlePrices()).map((h) => h.slug)).size;
  return { ok: true, message: `Прайс сохранён — цены на сайте и в корзине обновлены${stale ? `. Статей с прежней ценой: ${stale}, список под прайсом` : ""}` };
}

/** «Проверил»: суммы в статьях сверены с нынешним прайсом — список начинается заново */
export async function markArticlesChecked(): Promise<PriceState> {
  await requireAdmin();
  await saveCheckedPrices(await getPrices());
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Отмечено: суммы в статьях проверены" };
}
