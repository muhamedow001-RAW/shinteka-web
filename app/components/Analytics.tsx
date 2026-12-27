import { Suspense } from "react";
import Script from "next/script";
import type { Integrations } from "@/lib/integrations";
import { callScriptOk } from "@/lib/integrations";
import RouteHits from "./RouteHits";
import CookieBanner, { ConsentGate, type BannerText } from "./CookieConsent";

/**
 * Счётчики и колтрекинг из админки «Интеграции». Значения проверены при сохранении (только цифры / G-XXXX / https-ссылка
 * с домена сервиса), здесь проверяем ещё раз — в инлайн-скрипт попадают только безопасные строки.
 * Грузятся только после согласия посетителя в баннере cookie (152-ФЗ); без счётчиков баннера нет.
 */
export default function Analytics({ cfg, banner }: { cfg: Integrations; banner: BannerText }) {
  const ym = /^\d{5,12}$/.test(cfg.metrikaId) ? cfg.metrikaId : "";
  const ga = /^G-[A-Z0-9]{4,15}$/.test(cfg.ga4Id) ? cfg.ga4Id : "";
  const vk = /^\d{5,12}$/.test(cfg.vkPixelId) ? cfg.vkPixelId : "";
  const call = cfg.callProvider && callScriptOk(cfg.callProvider, cfg.callScriptUrl) ? cfg.callScriptUrl : "";
  if (!ym && !ga && !vk && !call) return null;
  return (
    <>
    <CookieBanner t={banner} />
    <ConsentGate>
      {ym && (
        <Script id="metrika-init" strategy="afterInteractive">{`(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");ym(${ym},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:${cfg.webvisor ? "true" : "false"},defer:true});`}</Script>
      )}
      {ga && (
        <>
          <Script id="gtag-src" src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="gtag-init" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag("js",new Date());gtag("config","${ga}");`}</Script>
        </>
      )}
      {vk && (
        <Script id="vk-pixel-init" strategy="afterInteractive">{`var _tmr=window._tmr||(window._tmr=[]);_tmr.push({id:"${vk}",type:"pageView",start:(new Date()).getTime()});(function(d,w,id){if(d.getElementById(id))return;var ts=d.createElement("script");ts.async=true;ts.id=id;ts.src="https://top-fwz1.mail.ru/js/code.js";var f=function(){var s=d.getElementsByTagName("script")[0];s.parentNode.insertBefore(ts,s);};if(w.opera=="[object Opera]"){d.addEventListener("DOMContentLoaded",f,false);}else{f();}})(document,window,"tmr-code");`}</Script>
      )}
      {call && <Script id="calltracking" src={call} strategy="lazyOnload" />}
      <Suspense fallback={null}><RouteHits ym={ym} vk={vk} /></Suspense>
    </ConsentGate>
    </>
  );
}
