import Header from "@/components/Header";
import SectionsBar from "@/components/SectionsBar";
import Footer from "@/components/Footer";
import CallbackRoot from "@/components/CallbackRoot";
import TabBar from "@/components/TabBar";
import { CartProvider } from "@/components/cart";
import Analytics from "@/components/Analytics";
import { SITE } from "@/lib/site";
import { getIntegrations, getSections } from "@/lib/store";
import { tilesFor } from "@/lib/sections";

const orgLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/brand/logo-512.png`,
  telephone: SITE.phone,
};

/** Оболочка витрины: шапка, ряд разделов, подвал, корзина, «Перезвоните мне», счётчики. В админке её нет. */
export default async function SiteChrome({ children }: { children: React.ReactNode }) {
  const [integrations, sections] = await Promise.all([getIntegrations(), getSections()]);
  const v2 = sections.version === 2;
  const tiles = v2 ? tilesFor(sections, new Date()) : undefined;
  return (
    <>
      <CartProvider>
        <a href="#main" className="sr-only">К содержимому</a>
        <Header v2={v2} tiles={tiles} />
        <SectionsBar tiles={tiles} />
        <main id="main">{children}</main>
        <Footer />
        <TabBar phoneHref={SITE.phoneHref} v2={v2} />
      </CartProvider>
      <CallbackRoot />
      <Analytics cfg={integrations} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }} />
    </>
  );
}
