import Image from "next/image";
import Link from "next/link";
import { CartLink } from "./cart";
import CatalogMenu from "./CatalogMenu";
import { menuData } from "./nav-data";
import { getActivePoints } from "@/lib/store";
import { SITE } from "@/lib/site";

const PhoneIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
  </svg>
);

export default async function Header() {
  const points = await getActivePoints();
  return (
    <header className="hdr">
      <div className="hdr-top">
        <div className="wrap hdr-top-in">
          <span>Санкт-Петербург и Ленобласть</span>
          <span className="hdr-points">
            Точки:{" "}
            {points.map((p, i) => <span key={p.id}>{i > 0 && " · "}<Link href={`/shinomontazh/${p.slug}/`}>{p.name}</Link></span>)}
          </span>
          <nav className="hdr-links" aria-label="Покупателям">
            <Link href="/shinomontazh/ceny/">Цены на шиномонтаж</Link>
            <Link href="/dostavka/">Доставка и оплата</Link>
            <Link href="/sovety/">Советы</Link>
            <Link href="/kontakty/">Контакты</Link>
          </nav>
          <a href={SITE.phoneHref} className="hdr-tel">{SITE.phone}</a>
        </div>
      </div>
      <div className="wrap hdr-in">
        <Link href="/" className="hdr-logo" aria-label="Шинтека — на главную">
          <Image src="/brand/logo-dark.svg" alt="Шинтека" width={128} height={44} className="logo-full" priority />
          <Image src="/brand/icon.svg" alt="" width={40} height={40} className="logo-icon" priority />
        </Link>
        <CatalogMenu data={menuData()} />
        <form action="/poisk/" className="hdr-search" role="search">
          <input name="q" placeholder="Размер (205/55 R16), бренд или модель" aria-label="Поиск по размеру, бренду или модели" />
          <button type="submit">Найти</button>
        </form>
        <Link href="/zapis/" className="btn btn-primary btn-sm hdr-book">Записаться на шиномонтаж</Link>
        <Link href="/poisk/" className="hdr-find" aria-label="Поиск шин">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </Link>
        <a href={SITE.phoneHref} className="hdr-call" aria-label={`Позвонить ${SITE.phone}`}><PhoneIcon /></a>
        <CartLink />
      </div>
      <nav className="hdr-chips" aria-label="Быстрые ссылки">
        <Link href="/shiny/zimnie/">Зимние</Link>
        <Link href="/shiny/letnie/">Летние</Link>
        <Link href="/shinomontazh/">Шиномонтаж</Link>
        <Link href="/tochki/">Точки</Link>
        <Link href="/sovety/kalkulyator-shin/">Калькулятор</Link>
      </nav>
    </header>
  );
}
