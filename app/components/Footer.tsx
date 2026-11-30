import Image from "next/image";
import Link from "next/link";
import { getActivePoints } from "@/lib/store";
import { SIZES_LIST, sizeLabel } from "@/lib/catalog";
import { SITE } from "@/lib/site";

export default async function Footer() {
  const points = await getActivePoints();
  return (
    <footer className="ftr">
      <div className="wrap ftr-grid">
        <div>
          <Image src="/brand/logo-dark.svg" alt="Шинтека" width={128} height={44} />
          <p className="small" style={{ marginTop: 16 }}>Шины и шиномонтаж в {SITE.region}. Год производства — до оплаты, итог с монтажом — без доплат.</p>
          <p style={{ marginTop: 12 }}><a href={SITE.phoneHref}>{SITE.phone}</a></p>
        </div>
        <div>
          <h4>Точки</h4>
          <ul>{points.map((p) => <li key={p.id}><Link href={`/shinomontazh/${p.slug}/`}>{p.name}</Link> <span className="ftr-dim">· {p.hours}</span></li>)}</ul>
        </div>
        <div>
          <h4>Шины</h4>
          <ul>
            <li><Link href="/shiny/zimnie/">Зимние</Link></li>
            <li><Link href="/shiny/zimnie/shipovannye/">Шипованные</Link></li>
            <li><Link href="/shiny/letnie/">Летние</Link></li>
            <li><Link href="/shiny/vsesezonnye/">Всесезонные</Link></li>
          </ul>
        </div>
        <div>
          <h4>Покупателям</h4>
          <ul>
            <li><Link href="/shinomontazh/">Шиномонтаж и цены</Link></li>
            <li><Link href="/dostavka/">Доставка и оплата</Link></li>
            <li><Link href="/garantiya/">Гарантия и возврат</Link></li>
            <li><Link href="/sovety/">Советы</Link></li>
            <li><Link href="/kontakty/">Контакты</Link></li>
          </ul>
        </div>
      </div>
      <div className="wrap ftr-sizes">
        <span className="ftr-dim">Популярные размеры:</span>{" "}
        {SIZES_LIST.map((s) => <Link key={s.slug} href={`/shiny/${s.slug}/`}>{sizeLabel(s)}</Link>)}
      </div>
      <div className="wrap ftr-bottom ftr-dim">© {new Date().getFullYear()} Шинтека. Цены и наличие на сайте — не публичная оферта, подтверждаем при заказе.</div>
    </footer>
  );
}
