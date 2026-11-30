import { SITE } from "@/lib/site";

export default function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function Crumbs({ items }: { items: { name: string; href?: string }[] }) {
  const all = [{ name: "Главная", href: "/" }, ...items];
  return (
    <>
      <nav className="crumbs" aria-label="Хлебные крошки">
        {all.map((c, i) => <span key={i}>{c.href && i < all.length - 1 ? <a href={c.href}>{c.name}</a> : c.name}</span>)}
      </nav>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: all.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, ...(c.href ? { item: new URL(c.href, SITE.url).toString() } : {}) })),
      }} />
    </>
  );
}
