import { createHash } from "node:crypto";
import { SITE } from "./site";

/**
 * Адрес фото шины на нашем сайте вместо адреса поставщика: /foto/<id>-<метка исходного адреса>.jpg.
 * Метка меняется вместе с исходным адресом — новое фото не застрянет в кеше под старым именем.
 * Адрес полный (с доменом): он же идёт в разметку товара и фид.
 */
export const photoFile = (id: string, source: string) => `${id}-${createHash("sha256").update(source).digest("hex").slice(0, 10)}.jpg`;
export const sitePhoto = (id: string, source: string) => `${SITE.url}/foto/${photoFile(id, source)}`;
