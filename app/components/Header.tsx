import Link from "@/components/Link";
import CallbackButton from "./CallbackButton";
import { CartLink } from "./cart";
import CatalogMenu from "./CatalogMenu";
import { HomeOnly } from "./HomeChrome";
import Logo from "./Logo";
import { menuData } from "./nav-data";
import { SITE } from "@/lib/site";
import type { Tile } from "@/lib/sections";

const PhoneIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
  </svg>
);

/** v2 — «продаём шины, а не точки»: без кнопки «Адреса шиномонтажа», чипы на телефоне — товарные разделы по сезону */
export default async function Header({ v2, tiles = [] }: { v2?: boolean; tiles?: Tile[] }) {
  return (
    <header className={`hdr${v2 ? " hdr-v2" : ""}`}>
      <div className="hdr-top">
        <div className="wrap hdr-top-in">
          <span className="hdr-city">Санкт-Петербург и Ленобласть</span>
          {v2 ? (
            <nav className="hdr-links" aria-label="Покупателям">
              <Link href="/dostavka/">Доставка и самовывоз</Link>
              <Link href="/shinomontazh/ceny/">Шиномонтаж: цены</Link>
              <Link href="/voprosy/">Вопросы и блог</Link>
              <Link href="/kontakty/">Контакты</Link>
              <Link href="/partneram/">Партнёрам</Link>
            </nav>
          ) : (
            <nav className="hdr-links" aria-label="Покупателям">
              <Link href="/shinomontazh/ceny/">Цены на монтаж</Link>
              <Link href="/dostavka/">Доставка</Link>
              <Link href="/voprosy/">Вопросы</Link>
              <Link href="/blog/">Блог</Link>
              <Link href="/kontakty/">Контакты</Link>
              <Link href="/partneram/">Партнёрам</Link>
            </nav>
          )}
          <a href={SITE.phoneHref} className="hdr-tel">{SITE.phone}</a>
          <CallbackButton className="hdr-cb" />
        </div>
      </div>
      <div className="wrap hdr-in">
        <Link href="/" className="hdr-logo" aria-label="Шинтека — на главную">
          <Logo />
        </Link>
        <CatalogMenu data={menuData()} />
        <form action="/poisk/" className="hdr-search" role="search">
          <input name="q" placeholder="Размер (205/55 R16), бренд или модель" aria-label="Поиск по размеру, бренду или модели" />
          <button type="submit">Найти</button>
        </form>
        {!v2 && <HomeOnly><Link href="/tochki/" className="btn btn-primary btn-sm hdr-book">Адреса шиномонтажа</Link></HomeOnly>}
        <Link href="/poisk/" className="hdr-find" aria-label="Поиск шин">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </Link>
        <a href={SITE.phoneHref} className="hdr-call" aria-label={`Позвонить ${SITE.phone}`}><PhoneIcon /></a>
        <CartLink />
      </div>
      <nav className="hdr-chips" aria-label="Быстрые ссылки">
        {v2 ? (
          tiles.slice(0, 6).map((t) => <Link key={t.id} href={t.href}>{t.short}</Link>)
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
