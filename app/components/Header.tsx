import Link from "@/components/Link";
import CallbackButton from "./CallbackButton";
import { CartLink } from "./cart";
import CatalogMenu from "./CatalogMenu";
import { HomeOnly } from "./HomeChrome";
import Logo from "./Logo";
import { menuData } from "./nav-data";
import { contacts } from "@/lib/contacts";
import { pageTexts } from "@/lib/texts/render";
import type { Tile } from "@/lib/sections";

const PhoneIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
  </svg>
);

/** v2 — «продаём шины, а не точки»: без кнопки «Адреса шиномонтажа», чипы на телефоне — товарные разделы по сезону */
export default async function Header({ v2, tiles = [] }: { v2?: boolean; tiles?: Tile[] }) {
  const [{ phone, phoneHref }, t] = await Promise.all([contacts(), pageTexts("obshee")]);
  return (
    <header className={`hdr${v2 ? " hdr-v2" : ""}`}>
      <div className="hdr-top">
        <div className="wrap hdr-top-in">
          <span className="hdr-city">{t.r("header.city")}</span>
          {v2 ? (
            <nav className="hdr-links" aria-label="Покупателям">
              <Link href="/dostavka/">{t.s("header.dostavka")}</Link>
              <Link href="/shinomontazh/ceny/">{t.s("header.ceny")}</Link>
              <Link href="/voprosy/">{t.s("header.voprosy")}</Link>
              <Link href="/kontakty/">{t.s("header.kontakty")}</Link>
              <Link href="/partneram/">{t.s("header.partneram")}</Link>
            </nav>
          ) : (
            <nav className="hdr-links" aria-label="Покупателям">
              <Link href="/shinomontazh/ceny/">Цены на монтаж</Link>
              <Link href="/dostavka/">Доставка</Link>
              <Link href="/voprosy/">Вопросы</Link>
              <Link href="/blog/">Блог</Link>
              <Link href="/kontakty/">{t.s("header.kontakty")}</Link>
              <Link href="/partneram/">{t.s("header.partneram")}</Link>
            </nav>
          )}
          <a href={phoneHref} className="hdr-tel">{phone}</a>
          <CallbackButton className="hdr-cb" />
        </div>
      </div>
      <div className="wrap hdr-in">
        <Link href="/" className="hdr-logo" aria-label="Шинтека — на главную">
          <Logo />
        </Link>
        <CatalogMenu data={menuData()} />
        <form action="/poisk/" className="hdr-search" role="search">
          <input name="q" placeholder={t.s("header.search")} aria-label="Поиск по размеру, бренду или модели" />
          <button type="submit">{t.s("header.find")}</button>
        </form>
        {!v2 && <HomeOnly><Link href="/tochki/" className="btn btn-primary btn-sm hdr-book">{t.s("header.book")}</Link></HomeOnly>}
        <Link href="/poisk/" className="hdr-find" aria-label="Поиск шин">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </Link>
        <a href={phoneHref} className="hdr-call" aria-label={`Позвонить ${phone}`}><PhoneIcon /></a>
        <CartLink />
      </div>
      <nav className="hdr-chips" aria-label="Быстрые ссылки">
        {v2 ? (
          tiles.slice(0, 6).map((x) => <Link key={x.id} href={x.href}>{x.short}</Link>)
        ) : (
          <>
            <Link href="/shiny/zimnie/">Зимние</Link>
            <Link href="/shiny/letnie/">Летние</Link>
            <Link href="/shinomontazh/">Шиномонтаж</Link>
            <Link href="/tochki/">Точки</Link>
            <Link href="/sovety/kalkulyator-shin/">Калькулятор</Link>
          </>
        )}
      </nav>
    </header>
  );
}
