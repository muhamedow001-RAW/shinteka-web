import Image from "next/image";
import Link from "next/link";
import SizePicker from "@/components/SizePicker";
import TireCard from "@/components/TireCard";
import YandexMap from "@/components/YandexMap";
import { CATALOG, MOUNTING_PRICE, SIZES_LIST, pointQty, rub, sizeLabel } from "@/lib/catalog";
import { getActivePoints } from "@/lib/store";
import { SITE } from "@/lib/site";


export default async function Home() {
  const points = await getActivePoints();
  const hits = CATALOG.filter((t) => t.season === "winter" && pointQty(t) >= 4).sort((a, b) => a.price - b.price).slice(0, 8);
  return (
    <>
      <section className="hero">
        <div className="wrap hero-in">
          <div>
            <h1 className="display">Зимние шины в Санкт-Петербурге — с монтажом в день покупки</h1>
            <p className="lead">Шины и монтаж в одном месте: ставим в день покупки на своих точках, оплата при получении. {points.length} точки в СПб и Ленобласти.</p>
          </div>
          <Image src="/brand/owl.svg" alt="Сова Тека — помощник Шинтеки" width={180} height={180} className="hero-owl" />
        </div>
        <div className="wrap"><SizePicker /></div>
      </section>

      <section className="wrap section-tight">
        <div className="usp">
          <div><b>Монтаж в день покупки</b><span>Запись онлайн на свободное время</span></div>
          <div><b>Выдача и монтаж на каждой точке</b><span>Своими шинами — та же цена</span></div>
          <div><b>Оплата при получении</b><span>На точке или курьеру</span></div>
          <div><b>Доставка по СПб и Ленобласти</b><span>Стоимость и срок — при подтверждении заказа</span></div>
        </div>
      </section>

      <section className="wrap section">
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 24 }}>
          <h2 style={{ margin: 0 }}>Зимние шины в наличии</h2>
          <Link href="/shiny/zimnie/">Все зимние шины →</Link>
        </div>
        <div className="grid-4">{hits.map((t) => <TireCard key={t.id} t={t} />)}</div>
      </section>

      <section className="wrap section">
        <h2>Популярные размеры</h2>
        <div className="row">{SIZES_LIST.map((s) => <Link key={s.slug} className="chip" href={`/shiny/zimnie/${s.slug}/`}>{sizeLabel(s)}</Link>)}</div>
      </section>

      <section className="wrap section">
        <div className="grid-2 mount">
          <div>
            <h2>Шиномонтаж на наших точках</h2>
            <p className="muted">Цена за комплект из 4 колёс. Со своими шинами — та же цена.</p>
            <table className="t num" style={{ marginTop: 16 }}>
              <thead><tr><th>Диаметр</th><th>Комплект 4 колеса</th></tr></thead>
              <tbody>{[14, 15, 16, 17, 18, 19].map((d) => <tr key={d}><td>R{d}</td><td>{rub(MOUNTING_PRICE[d])}</td></tr>)}</tbody>
            </table>
            <div className="row" style={{ marginTop: 24 }}>
              <Link className="btn btn-primary" href="/zapis/">Записаться на монтаж</Link>
              <Link className="btn btn-quiet" href="/shinomontazh/">Все цены</Link>
            </div>
          </div>
          <div>
            <YandexMap apiKey={SITE.ymapsKey} points={points.map((p) => ({ ...p, href: `/shinomontazh/${p.slug}/` }))} height={380} />
            <ul className="pt-list">
              {points.map((p) => <li key={p.id}><Link href={`/shinomontazh/${p.slug}/`}><b>{p.name}</b></Link><span className="small muted">{p.address} · {p.hours}</span></li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="wrap section">
        <div className="advice">
          <Image src="/brand/owl-advice.svg" alt="" width={96} height={96} />
          <div>
            <h3>Сова Тека советует</h3>
            <p className="muted">В Петербурге зимой чаще каша и гололёд, чем глубокий снег. Для города подойдут и шипы, и «липучка»; если часто ездите за город или в Ленобласть — берите шипы.</p>
            <Link href="/sovety/kak-vybrat-zimnie-shiny/">Как выбрать зимние шины →</Link>
          </div>
        </div>
      </section>
    </>
  );
}
