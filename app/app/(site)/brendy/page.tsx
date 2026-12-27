import { pageMeta, pageTexts } from "@/lib/texts/render";
import Link from "@/components/Link";
import BrandLogo, { hasBrandLogo } from "@/components/BrandLogo";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { allBrands, brandsInStock, catalog, filterPath, rub } from "@/lib/catalog";
import { brandKey, brandSummary } from "@/lib/brands";
import { getBrandTexts } from "@/lib/store";
import { SITE } from "@/lib/site";

// цены и остатки из Tires Sync обновляются в фоне — страница пересобирается не реже раза в 5 минут
export const revalidate = 300;

export const generateMetadata = () => pageMeta("brendy", "/brendy/", { "первые бренды": allBrands().slice(0, 6).map((b) => b.name).join(", "), "ещё": allBrands().length - 6 });

export default async function Brands() {
  const texts = await getBrandTexts();
  const list = brandsInStock().map((b) => brandSummary(catalog(), b.slug)).filter((x) => x !== null).sort((a, b) => b.count - a.count);
  const rest = allBrands().filter((b) => !list.some((x) => x.slug === b.slug)).sort((a, b) => a.name.localeCompare(b.name, "ru"));
  const t = await pageTexts("brendy", { "брендов": list.length + rest.length, "в наличии": list.length });
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "Бренды" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
      </section>
      <div className="brand-models brand-index">
        {list.map((b) => (
          <Link key={b.slug} href={filterPath({ brand: b.slug })} className="brand-model">
            {hasBrandLogo(b.slug) && <BrandLogo slug={b.slug} name="" height={22} />}<b className="brand-index-name">{b.name}</b>
            {texts[brandKey(b.slug, texts)]?.tagline && <span className="small">{texts[brandKey(b.slug, texts)].tagline}</span>}
            <span className="small muted">{b.models.length} моделей · {b.sizes.length} размеров{b.countries.length ? ` · ${b.countries.join(", ")}` : ""}</span>
            <span className="num">от {rub(b.min)}</span>
          </Link>
        ))}
      </div>
      {rest.length > 0 && (
        <section className="section-tight">
          <h2>{t.r("rest.h2")}</h2>
          {t.p("rest.text", { className: "muted" })}
          <div className="brand-models brand-index">
            {rest.map((b) => (
              <Link key={b.slug} href={filterPath({ brand: b.slug })} className="brand-model">
                {hasBrandLogo(b.slug) && <BrandLogo slug={b.slug} name="" height={22} />}<b className="brand-index-name">{b.name}</b>
                {texts[brandKey(b.slug, texts)]?.tagline && <span className="small">{texts[brandKey(b.slug, texts)].tagline}</span>}
                <span className="small muted">нет в наличии</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "Бренды шин",
        itemListElement: [...list, ...rest].map((b, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE.url}${filterPath({ brand: b.slug })}`, name: b.name })),
      }} />
    </div>
  );
}
