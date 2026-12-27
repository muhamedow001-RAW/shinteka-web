import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { SITEMAP_IDS } from "./sitemap";

const DISALLOW = ["/korzina", "/zakaz", "/oformlenie", "/zapis", "/admin", "/prosmotr", "/api", "/poisk"];
// Адреса с параметрами целиком («/*?») не закрываем. Для Яндекса Disallow сильнее Clean-param: ссылки с метками (utm, ysclid)
// были бы запрещёнными страницами и не передавали вес чистому адресу. Google по меткам ведёт canonical — его надо увидеть.
const FILTERS = ["/*?*sort=", "/*?*tochka=", "/*?*komplekt="];
const CLEAN = "sort&tochka&komplekt&season&utm_source&utm_medium&utm_campaign&utm_content&utm_term&utm_referrer&yclid&ysclid&gclid&fbclid&from&erid";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Яндекс: Clean-param склеивает URL с сортировкой и UTM-метками с чистым адресом
      { userAgent: "Yandex", allow: "/", disallow: DISALLOW, other: { "Clean-param": `${CLEAN} /` } },
      { userAgent: "*", allow: "/", disallow: [...DISALLOW, ...FILTERS] },
    ],
    sitemap: [`${SITE.url}/sitemap.xml`, ...SITEMAP_IDS.map((id) => `${SITE.url}/sitemap/${id}.xml`)],
  };
}
