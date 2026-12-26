import Header from "@/components/Header";
import SectionsBar from "@/components/SectionsBar";
import Footer from "@/components/Footer";
import CallbackRoot from "@/components/CallbackRoot";
import TabBar from "@/components/TabBar";
import { CartProvider } from "@/components/cart";
import Analytics from "@/components/Analytics";
import JsonLd from "@/components/JsonLd";
import { profileName } from "@/lib/integrations";
import { ORG_ID, RETURN_POLICY } from "@/lib/ld";
import { SITE } from "@/lib/site";
import type { Legal } from "@/lib/legal";
import { getIntegrations, getLegal, getSections } from "@/lib/store";
import { tilesFor } from "@/lib/sections";

const orgLd = (profiles: string[], legal: Legal) => ({
  "@context": "https://schema.org",
  "@type": ["Organization", "OnlineStore"],
  "@id": ORG_ID,
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/brand/logo-512.png`,
  telephone: SITE.phone,
  description: "Интернет-магазин шин со своими точками шиномонтажа в Санкт-Петербурге и Ленинградской области",
  areaServed: [{ "@type": "City", name: "Санкт-Петербург" }, { "@type": "AdministrativeArea", name: "Ленинградская область" }],
  hasMerchantReturnPolicy: RETURN_POLICY,
  // из админки «Реквизиты»; адрес не берём: у ИП это домашний, а адреса точек есть на их страницах
  ...(legal.operator ? { legalName: legal.operator } : {}),
  ...(legal.inn ? { taxID: legal.inn } : {}),
  ...(legal.email ? { email: legal.email } : {}),
  ...(profiles.length ? { sameAs: profiles } : {}),
});

/** Оболочка витрины: шапка, ряд разделов, подвал, корзина, «Перезвоните мне», счётчики. В админке её нет. */
export default async function SiteChrome({ children }: { children: React.ReactNode }) {
  const [integrations, sections, legal] = await Promise.all([getIntegrations(), getSections(), getLegal()]);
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
      <JsonLd data={orgLd((integrations.profiles ?? []).filter((u) => profileName(u)), legal)} />
    </>
  );
}
