import "server-only";
import { normPhone, phoneText } from "./phone";
import { SITE } from "./site";
import { pageEdit } from "./texts/store";

export interface Contacts { phone: string; phoneHref: string; phone2: string; phone2Href: string }

/** Общие телефоны: исходные — в lib/site.ts, правка — «Страницы и тексты → Шапка, подвал и телефоны» */
export async function contacts(): Promise<Contacts> {
  const t = (await pageEdit("obshee")).texts;
  const one = (key: string, def: string) => {
    const v = t[key];
    if (typeof v !== "string") return def;
    const n = normPhone(v);
    return n ? phoneText(n) : v === "" && key.endsWith("phone2") ? "" : def;
  };
  const phone = one("contacts.phone", SITE.phone), phone2 = one("contacts.phone2", SITE.phone2);
  const href = (p: string) => (p ? `tel:${normPhone(p)}` : "");
  return { phone, phoneHref: href(phone), phone2, phone2Href: href(phone2) };
}
