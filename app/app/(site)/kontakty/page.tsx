import type { Metadata } from "next";
import { og } from "@/lib/seo";
import Link from "@/components/Link";
import CallbackButton from "@/components/CallbackButton";
import YandexMap from "@/components/YandexMap";
import { Crumbs } from "@/components/JsonLd";
import { getActivePoints } from "@/lib/store";
import { SITE, ymapsUrl } from "@/lib/site";

// точки меняются в админке — пересобираем страницу не реже раза в 5 минут
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Контакты — телефон и адреса точек в СПб и Янино",
  description: `Контакты Шинтеки: телефон ${SITE.phone}, адреса и часы работы точек выдачи и шиномонтажа в Санкт-Петербурге и Ленобласти на карте.`,
  alternates: { canonical: "/kontakty/" }, openGraph: og("/kontakty/"),
};

const tel = (s: string) => `tel:${s.replace(/[^\d+]/g, "")}`;

export default async function Kontakty() {
  const points = await getActivePoints();
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Контакты" }]} />
      <section className="section-tight">
        <h1>Контакты</h1>
        <p className="lead">Общий телефон: <a href={SITE.phoneHref}><b>{SITE.phone}</b></a>. Подскажем по размеру и наличию, подтвердим заказ.</p>
        <p><CallbackButton variant="quiet" label="Перезвоните мне" /> <span className="small muted">— оставьте номер и вопрос, перезвоним с ответом</span></p>
      </section>

      <YandexMap apiKey={SITE.ymapsKey} points={points.map((p) => ({ ...p, href: `/shinomontazh/${p.slug}/` }))} height={420} />

      <div className="grid-3" style={{ marginTop: 24 }}>
        {points.map((p) => (
          <div key={p.id} className="card stack">
            <h2 className="h3">{p.name}</h2>
            <span>{p.address}</span>
            <span className="small muted">{p.hours}</span>
            <a href={tel(p.phone)}>{p.phone}</a>
            <div className="row">
              <Link className="btn btn-quiet btn-sm" href={`/shinomontazh/${p.slug}/`}>О точке</Link>
              <a className="btn btn-quiet btn-sm" href={ymapsUrl(p.address)} target="_blank" rel="noopener">Яндекс Карты</a>
            </div>
          </div>
        ))}
      </div>

      <section className="section-tight prose">
        <h2>Реквизиты</h2>
        <p className="muted">Реквизиты продавца (наименование, ИНН, ОГРН, юридический адрес) будут добавлены.</p>
      </section>

      <section className="section-tight prose">
        <h2>Ещё полезно</h2>
        <ul>
          <li><Link href="/dostavka/">Доставка и оплата</Link></li>
          <li><Link href="/garantiya/">Гарантия и возврат</Link></li>
          <li><Link href="/tochki/">Все точки на карте</Link></li>
        </ul>
      </section>
    </div>
  );
}
