import type { Metadata } from "next";
import Link from "next/link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { BRANDS, CATALOG, filterPath, rub } from "@/lib/catalog";
import { brandKey, brandSummary } from "@/lib/brands";
import { getBrandTexts } from "@/lib/store";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Бренды шин в Санкт-Петербурге — все производители",
  description: `Шины ${BRANDS.map((b) => b.name).join(", ")} в Шинтеке: модели, размеры и цены по каждому бренду, монтаж в день покупки.`,
  alternates: { canonical: "/brendy/" },
};

export default async function Brands() {
  const texts = await getBrandTexts();
  const list = BRANDS.map((b) => brandSummary(CATALOG, b.slug)).filter((x) => x !== null).sort((a, b) => b.count - a.count);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "Бренды" }]} />
      <section className="section-tight">
        <h1>Бренды шин</h1>
        <p className="lead">{list.length} производителей в наличии. На странице бренда — модели, размеры и поиск только по его шинам.</p>
      </section>
      <div className="brand-models brand-index">
        {list.map((b) => (
          <Link key={b.slug} href={filterPath({ brand: b.slug })} className="brand-model">
            <b className="brand-index-name">{b.name}</b>
            {texts[brandKey(b.slug, texts)]?.tagline && <span className="small">{texts[brandKey(b.slug, texts)].tagline}</span>}
            <span className="small muted">{b.models.length} моделей · {b.sizes.length} размеров{b.countries.length ? ` · ${b.countries.join(", ")}` : ""}</span>
            <span className="num">от {rub(b.min)}</span>
          </Link>
        ))}
      </div>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "Бренды шин",
        itemListElement: list.map((b, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE.url}${filterPath({ brand: b.slug })}`, name: b.name })),
      }} />
    </div>
  );
}
