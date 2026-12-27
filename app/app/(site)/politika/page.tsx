import { Crumbs } from "@/components/JsonLd";
import Operator, { PdContact } from "@/components/Operator";
import CookieReset from "@/components/CookieReset";
import { getIntegrations, getLegal } from "@/lib/store";
import { smsConfigured } from "@/lib/sms";
import { pageMeta, pageTexts } from "@/lib/texts/render";

export const generateMetadata = () => pageMeta("politika", "/politika/");
export const dynamic = "force-dynamic";

export default async function Politika() {
  const [legal, i] = await Promise.all([getLegal(), getIntegrations()]);
  const counters = [
    i.metrikaId && "Яндекс Метрика (ООО «Яндекс»)",
    i.vkPixelId && "пиксель VK Рекламы (ООО «ВК»)",
    i.ga4Id && "Google Analytics (Google LLC, США)",
    i.callProvider && "сервис отслеживания звонков",
  ].filter(Boolean) as string[];
  const stats = counters.length > 0;
  const t = await pageTexts("politika", { "счётчики": counters.join(", ") });
  return (
    <div className="wrap prose section-tight" style={{ maxWidth: 820 }}>
      <Crumbs items={[{ name: "Политика обработки персональных данных" }]} />
      <h1>{t.r("hero.h1")}</h1>
      {t.p("hero.lead", { className: "lead" })}
      <Operator legal={legal} />

      <h2>{t.r("data.h2")}</h2>
      <ul>
        {t.li("data.list")}
        {stats && <li>{t.r("data.stats")}</li>}
      </ul>
      {t.p("data.text")}

      <h2>{t.r("why.h2")}</h2>
      <ul>
        {t.li("why.list")}
        {stats && <li>{t.r("why.stats")}</li>}
      </ul>
      {t.p("why.text")}

      <h2>{t.r("basis.h2")}</h2>
      {t.p("basis.text")}

      <h2>{t.r("basis.h2b")}</h2>
      {t.p("basis.textB")}

      <h2>{t.r("share.h2")}</h2>
      <ul>
        {t.li("share.list")}
        {smsConfigured() && <li>{t.r("share.sms")}</li>}
        <li>{t.r("share.bots")}</li>
        {stats && <li>{t.r("share.stats")}</li>}
        {i.ga4Id && <li>{t.r("share.ga")}</li>}
      </ul>
      {t.p("share.text")}

      <h2>{t.r("keep.h2")}</h2>
      {t.p("keep.text")}

      <h2>{t.r("keep.h2b")}</h2>
      {t.p("keep.textB")}

      <h2>{t.r("cookie.h2")}</h2>
      {stats ? <>{t.p("cookie.on")}<CookieReset /></> : t.p("cookie.off")}

      <h2>{t.r("rights.h2")}</h2>
      <ul>{t.li("rights.list")}</ul>
      <p>{t.r("rights.ask")} <PdContact email={legal.email} />{t.r("rights.askEnd")}</p>

      <h2>{t.r("rights.h2b")}</h2>
      {t.p("rights.textB")}
    </div>
  );
}
