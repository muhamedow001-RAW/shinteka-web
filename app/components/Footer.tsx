import Logo from "./Logo";
import Link from "@/components/Link";
import CallbackButton from "./CallbackButton";
import { profileName } from "@/lib/integrations";
import { getActivePoints, getIntegrations } from "@/lib/store";
import { contacts } from "@/lib/contacts";
import { pageTexts } from "@/lib/texts/render";

/** Год по Москве: сервер может жить по UTC */
const mskYear = () => new Date(Date.now() + 3 * 3600e3).getUTCFullYear();

export default async function Footer() {
  const [points, integrations, tel, t] = await Promise.all([getActivePoints(), getIntegrations(), contacts(), pageTexts("obshee", { "год": mskYear() })]);
  const profiles = (integrations.profiles ?? []).map((url) => ({ url, name: profileName(url) })).filter((p) => p.name);
  return (
    <footer className="ftr">
      <div className="wrap ftr-grid">
        <div>
          <p className="ftr-h">{t.r("footer.h1")}</p>
          <ul>
            <li><Link href="/shiny/zimnie/">Зимние</Link></li>
            <li><Link href="/shiny/zimnie/shipovannye/">Зимние шипованные</Link></li>
            <li><Link href="/shiny/zimnie/neshipovannye/">Зимние нешипованные</Link></li>
            <li><Link href="/shiny/letnie/">Летние</Link></li>
            <li><Link href="/shiny/na-avto/">По марке авто</Link></li>
            <li><Link href="/shiny/dlya-krossoverov/">Для кроссоверов</Link></li>
            <li><Link href="/shiny/legkogruzovye/">Лёгкогрузовые (C)</Link></li>
            <li><Link href="/shiny/runflat/">RunFlat</Link></li>
            <li><Link href="/shiny-s-ustanovkoy/">Шины с установкой</Link></li>
            <li><Link href="/sovety/kalkulyator-shin/">Шинный калькулятор</Link></li>
          </ul>
        </div>
        <div>
          <p className="ftr-h">{t.r("footer.h2")}</p>
          <ul>
            <li><Link href="/shinomontazh/ceny/">Цены</Link></li>
            <li><Link href="/shinomontazh/remont-shin/">Ремонт шин</Link></li>
            <li><Link href="/shinomontazh/remont-diskov/">Ремонт дисков</Link></li>
            {points.map((p) => <li key={p.id}><Link href={`/shinomontazh/${p.slug}/`}>{p.name}</Link></li>)}
            <li><Link href="/tochki/">Точки на карте</Link></li>
          </ul>
        </div>
        <div>
          <p className="ftr-h">{t.r("footer.h3")}</p>
          <ul>
            <li><Link href="/dostavka/">Доставка и оплата</Link></li>
            <li><Link href="/garantiya/">Гарантия и возврат</Link></li>
            <li><Link href="/voprosy/">Вопросы и ответы</Link></li>
            <li><Link href="/blog/">Блог</Link></li>
            <li><Link href="/sovety/">Советы</Link></li>
            <li><Link href="/brendy/">Бренды шин</Link></li>
            <li><Link href="/redakciya/">Как мы проверяем материалы</Link></li>
            <li><Link href="/politika/">Политика обработки данных</Link></li>
            <li><Link href="/o-nas/">О нас</Link></li>
            <li><Link href="/kontakty/">Контакты</Link></li>
            <li><Link href="/partneram/">Партнёрам: шиномонтажам и магазинам</Link></li>
          </ul>
        </div>
        <div>
          <p className="ftr-h">{t.r("footer.h4")}</p>
          <p><a href={tel.phoneHref} className="ftr-tel nowrap">{tel.phone}</a>{tel.phone2 && <><br /><a href={tel.phone2Href} className="ftr-tel nowrap">{tel.phone2}</a></>}</p>
          <p><CallbackButton className="ftr-cb" /></p>
          {/* адреса текстом — для локального поиска; данные из админки */}
          <ul className="ftr-addr">
            {points.map((p) => <li key={p.id}><b>{p.name}</b><span className="ftr-dim">{p.address}{p.hours ? ` · ${p.hours}` : ""}</span></li>)}
          </ul>
          {profiles.length > 0 && <ul className="ftr-prof" aria-label="Мы на картах и в соцсетях">{profiles.map((p) => <li key={p.url}><a href={p.url} target="_blank" rel="noopener me">{p.name}</a></li>)}</ul>}
        </div>
      </div>
      <div className="wrap ftr-bottom ftr-dim">
        <span role="img" aria-label="Шинтека"><Logo /></span>
        <span>{t.r("footer.copy")}</span>
        <span>{t.r("footer.offer")}</span>
      </div>
    </footer>
  );
}
