import Link from "@/components/Link";
import { Icon, type IconName } from "./icons";

/** «Что хотите сделать?» — частые дела владельца обычными словами, одним нажатием (владелец 23.12: «не понимаю, где что нажать») */
export default function QuickTiles({ siteVersion, drafts }: { siteVersion: 1 | 2; drafts: number }) {
  const tiles: { href: string; icon: IconName; title: string; text: string; out?: boolean }[] = [
    { href: "/", icon: "home", title: "Посмотреть сайт", text: "как его видит покупатель", out: true },
    { href: "/admin/teksty/", icon: "article", title: "Изменить тексты сайта", text: "заголовки, вопросы, кнопки, телефоны" },
    { href: "/admin/zakazy/", icon: "cart", title: "Открыть заказы", text: "кто заказал, поменять статус" },
    { href: "/admin/ceny/", icon: "tag", title: "Поменять цены монтажа", text: "прайс, диски, хранение" },
    { href: "/admin/dostavka/", icon: "truck", title: "Поменять доставку", text: "зоны и цены" },
    { href: "/admin/glavnaya/", icon: "dashboard", title: `Выбрать вид сайта`, text: `сейчас версия ${siteVersion} из 2` },
    { href: "/admin/stati/", icon: "article", title: "Проверить статьи", text: drafts ? `ждут одобрения: ${drafts}` : "новых черновиков нет" },
    { href: "/admin/tochki/", icon: "pin", title: "Изменить точки", text: "адреса, часы, телефоны" },
  ];
  return (
    <section className="adm-quick" aria-labelledby="adm-quick-h">
      <h2 className="adm-h2" id="adm-quick-h">Что хотите сделать?</h2>
      <ul>
        {tiles.map((t) => {
          const body = <><span className="adm-kpi-ic" aria-hidden="true"><Icon name={t.icon} /></span><b>{t.title}</b><span className="adm-kpi-hint">{t.text}</span></>;
          return <li key={t.href}>{t.out ? <a href={t.href} target="_blank" rel="noopener">{body}</a> : <Link href={t.href}>{body}</Link>}</li>;
        })}
      </ul>
    </section>
  );
}
