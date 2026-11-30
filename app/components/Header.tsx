import Image from "next/image";
import Link from "next/link";
import { CartLink } from "./cart";
import { SITE } from "@/lib/site";

export default function Header() {
  return (
    <header className="hdr">
      <div className="wrap hdr-in">
        <Link href="/" className="hdr-logo" aria-label="Шинтека — на главную">
          <Image src="/brand/logo-dark.svg" alt="Шинтека" width={128} height={44} className="logo-full" priority />
          <Image src="/brand/icon.svg" alt="" width={40} height={40} className="logo-icon" priority />
        </Link>
        <form action="/poisk/" className="hdr-search" role="search">
          <input name="q" placeholder="Размер, например 205/55 R16" aria-label="Поиск по размеру или модели" />
          <button type="submit">Найти</button>
        </form>
        <nav className="hdr-nav" aria-label="Разделы">
          <Link href="/shiny/zimnie/">Зимние</Link>
          <Link href="/shiny/letnie/">Летние</Link>
          <Link href="/shinomontazh/">Шиномонтаж</Link>
          <Link href="/tochki/">Точки</Link>
        </nav>
        <a href={SITE.phoneHref} className="hdr-tel">{SITE.phone}</a>
        <CartLink />
      </div>
    </header>
  );
}
