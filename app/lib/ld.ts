import { SITE } from "./site";

// Общие куски разметки schema.org. Только то, что подтверждено на страницах «Гарантия и возврат» и «Доставка».
export const ORG_ID = `${SITE.url}/#org`;

/** Возврат: 7 дней после получения, на любой точке; доставку возврата закон разрешает удержать (стр. /garantiya/) */
export const RETURN_POLICY = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: "RU",
  returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
  merchantReturnDays: 7,
  returnMethod: "https://schema.org/ReturnInStore",
  returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
  merchantReturnLink: `${SITE.url}/garantiya/`,
};

/** Доставка по зонам: границы зон в разметке не выразить, поэтому — верхняя цена (дороже в зоне доставки не бывает).
 *  Регион не указываем: Google понимает его только для США, Австралии и Японии */
export const shippingLd = (zones: { price: number }[]) => ({
  "@type": "OfferShippingDetails",
  shippingRate: { "@type": "MonetaryAmount", maxValue: Math.max(...zones.map((z) => z.price)), currency: "RUB" },
  shippingDestination: { "@type": "DefinedRegion", addressCountry: "RU" },
});
