import * as business from "./pages/business";
import * as catalog from "./pages/catalog";
import { glavnaya } from "./pages/home";
import * as info from "./pages/info";
import * as more from "./pages/more";
import * as service from "./pages/service";
import type { PageDef } from "./types";

/** Все страницы, тексты которых правятся в админке «Страницы и тексты» */
export const PAGES = {
  glavnaya, obshee: more.obshee,
  dostavka: info.dostavka, garantiya: info.garantiya, kontakty: info.kontakty, "o-nas": info.oNas, tochki: info.tochki,
  redakciya: info.redakciya, politika: info.politika, soglasie: info.soglasie,
  shinomontazh: service.shinomontazh, ceny: service.ceny, "remont-shin": service.remontShin, "remont-diskov": service.remontDiskov, tochka: service.tochka, ustanovka: service.ustanovka,
  katalog: catalog.katalog, letnie: catalog.letnie, brend: catalog.brend, model: catalog.model, kartochka: catalog.kartochka, krossovery: catalog.krossovery, legkogruzovye: catalog.legkogruzovye, runflat: catalog.runflat,
  "na-avto": catalog.naAvto, mashina: catalog.mashina, marka: catalog.marka, brendy: catalog.brendy,
  poisk: more.poisk, korzina: more.korzina, zakaz: more.zakaz, "net-stranicy": more.net,
  sovety: more.sovety, voprosy: more.voprosy, blog: more.blog, kalkulyator: more.kalkulyator,
  partneram: business.partneram, shinomontazham: business.shinomontazham, "bez-sklada": business.bezSklada, "punkt-vydachi": business.punktVydachi,
};
export type PageId = keyof typeof PAGES;
export const findPage = (id: string): PageDef | null => (Object.hasOwn(PAGES, id) ? (PAGES[id as PageId] as PageDef) : null);
