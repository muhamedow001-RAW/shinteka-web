"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { clean } from "@/lib/security";
import { getDelivery, saveDelivery } from "@/lib/store";

const ZoneSchema = z.object({
  id: z.string().regex(/^z\d{1,2}$/),
  name: z.string().min(2).max(80),
  price: z.number().int().min(0).max(100_000),
  poly: z.array(z.tuple([z.number().min(58).max(62), z.number().min(27).max(35)])).min(3).max(300),
});

/** Сохраняем цены, названия и границы. Набор зон и цвета — как в текущих данных. */
export async function saveZones(input: unknown): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const p = z.object({ zones: z.array(ZoneSchema).min(1).max(10), note: z.string().max(300) }).safeParse(input);
  if (!p.success) return { ok: false, message: "Проверьте цены (целые рубли) и названия зон" };
  const cur = await getDelivery();
  const zones = cur.zones.map((z0) => {
    const n = p.data.zones.find((x) => x.id === z0.id);
    return n ? { ...z0, name: clean(n.name, 80), price: n.price, poly: n.poly } : z0;
  });
  await saveDelivery({ zones, note: clean(p.data.note, 300) });
  revalidatePath("/", "layout");
  return { ok: true, message: "Сохранено — карта и цены на сайте и в корзине обновлены" };
}
