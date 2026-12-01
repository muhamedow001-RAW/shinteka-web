import { requireAdmin } from "@/lib/auth";
import { BRANDS, CATALOG } from "@/lib/catalog";
import { brandSummary } from "@/lib/brands";
import { getBrandTexts } from "@/lib/store";
import BrandsForm from "./BrandsForm";

export default async function AdminBrands() {
  await requireAdmin();
  const texts = await getBrandTexts();
  const brands = BRANDS.map((b) => ({ slug: b.slug, name: b.name, models: brandSummary(CATALOG, b.slug)?.models.length ?? 0 }));
  return (
    <>
      <h1>Бренды: описания</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Текст показывается на странице бренда (/shiny/&lt;бренд&gt;/). Пишите только проверенные факты: страна, чем известен, для каких дорог. Пусто — сайт покажет сводку из каталога (модели, цены, страна производства).</p>
      <BrandsForm brands={brands} initial={texts} />
    </>
  );
}
