import { requireAdmin } from "@/lib/auth";
import { allBrands as brandsInStock, catalog } from "@/lib/catalog";
import { brandKey, brandSummary } from "@/lib/brands";
import { getBrandTexts } from "@/lib/store";
import BrandsForm from "./BrandsForm";
import Versions from "../_shell/Versions";
import { stamp } from "../_shell/stamp";

export default async function AdminBrands() {
  await requireAdmin();
  const all = await getBrandTexts();
  // описания по умолчанию — под slug бренда из каталога (в фиде имя может быть «Nokian Tyres» и т. п.)
  const texts = Object.fromEntries(brandsInStock().map((b) => [b.slug, all[brandKey(b.slug, all)]]).filter(([, t]) => t));
  const brands = brandsInStock().map((b) => ({ slug: b.slug, name: b.name, models: brandSummary(catalog(), b.slug)?.models.length ?? 0 }));
  return (
    <>
      <h1>Бренды: описания</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Текст показывается на странице бренда (/shiny/&lt;бренд&gt;/). Пишите только проверенные факты: страна, чем известен, для каких дорог. Пусто — сайт покажет сводку из каталога (модели, цены, страна производства).</p>
      <BrandsForm key={stamp(texts)} brands={brands} initial={texts} />
      <Versions file="brands.json" title="Версии описаний брендов" />
    </>
  );
}
