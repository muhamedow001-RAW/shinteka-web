"use client";
import SaveBar from "../_shell/SaveBar";
import { useToastAction } from "../_shell/toast";
import { useUnsaved } from "../_shell/unsaved";
import { useActionState, useEffect, useRef } from "react";
import { CALL_PROVIDERS, type Integrations } from "@/lib/integrations";
import { saveIntegrationsForm, type IntegrationState } from "./actions";

const F = ({ name, label, hint, cfg, err, placeholder }: { name: keyof Integrations; label: string; hint: string; cfg: Integrations; err?: string; placeholder?: string }) => (
  <div className={`field${err ? " err" : ""}`}>
    <label htmlFor={`i-${name}`}>{label}</label>
    <input id={`i-${name}`} name={name} defaultValue={String(cfg[name] ?? "")} placeholder={placeholder} autoComplete="off" />
    <span className="small muted">{hint}</span>
    {err && <span className="small err-text">{err}</span>}
  </div>
);

export default function IntegrationsForm({ cfg: saved }: { cfg: Integrations }) {
  const [st, action, pending] = useActionState<IntegrationState, FormData>(useToastAction(saveIntegrationsForm), { ok: true, message: "" });
  const form = useRef<HTMLFormElement>(null);
  const { dirty, reset } = useUnsaved(form, st.n);
  useEffect(() => {
    if (st.ok && st.message) reset();
  }, [st]); // eslint-disable-line react-hooks/exhaustive-deps
  const cfg = st.values ?? saved;
  const e = st.errors ?? {};
  return (
    <form ref={form} key={st.n ?? 0} action={action} className="stack">
      <section className="panel stack">
        <h2>Счётчики</h2>
        <div className="adm-form">
          <F name="metrikaId" label="Яндекс Метрика — номер счётчика" hint="metrika.yandex.ru → Добавить счётчик → номер над названием" cfg={cfg} err={e.metrikaId} placeholder="12345678" />
          <label className="field row small" style={{ alignSelf: "center" }}><input type="checkbox" name="webvisor" defaultChecked={cfg.webvisor} /> Вебвизор (запись действий посетителей)</label>
          <F name="ga4Id" label="Google Analytics 4 — идентификатор" hint="Администратор → Потоки данных → Идентификатор (G-…)" cfg={cfg} err={e.ga4Id} placeholder="G-XXXXXXXXXX" />
          <F name="vkPixelId" label="VK Реклама — номер пикселя" hint="ads.vk.com → Сайты → Пиксели → ID (для ретаргетинга)" cfg={cfg} err={e.vkPixelId} placeholder="3456789" />
        </div>
      </section>

      <section className="panel stack">
        <h2>Подтверждение сайта в поисковиках</h2>
        <div className="adm-form">
          <F name="yandexVerification" label="Яндекс Вебмастер — код" hint="webmaster.yandex.ru → Добавить сайт → «Метатег»: только значение content" cfg={cfg} err={e.yandexVerification} />
          <F name="googleVerification" label="Google Search Console — код" hint="search.google.com/search-console → «HTML-тег»: только значение content" cfg={cfg} err={e.googleVerification} />
        </div>
      </section>

      <section className="panel stack">
        <h2>Наши страницы на картах и в соцсетях</h2>
        <div className={`field${e.profiles ? " err" : ""}`}>
          <label htmlFor="i-profiles">Ссылки — каждая с новой строки</label>
          <textarea id="i-profiles" name="profiles" rows={4} defaultValue={(cfg.profiles ?? []).join("\n")} placeholder={"https://yandex.ru/maps/org/…\nhttps://2gis.ru/spb/firm/…"} />
          <span className="small muted">Появятся в подвале сайта и в разметке для поисковиков: так Яндекс, Google и нейросети понимают, что карточки и сайт — одна компания.</span>
          {e.profiles && <span className="small err-text">{e.profiles}</span>}
        </div>
      </section>

      <section className="panel stack">
        <h2>Телефония и колтрекинг</h2>
        <p className="small muted">Колтрекинг подменяет номер на сайте и показывает, с какой рекламы пришёл звонок; виджет — кнопка «Перезвоните мне». Номер на сайте останется ваш, пока сервис не настроен.</p>
        <div className="adm-form">
          <div className={`field${e.callProvider ? " err" : ""}`}>
            <label htmlFor="i-callProvider">Сервис</label>
            <select id="i-callProvider" name="callProvider" defaultValue={cfg.callProvider}>
              <option value="">— не подключён —</option>
              {Object.entries(CALL_PROVIDERS).map(([id, p]) => <option key={id} value={id}>{p.name} — {p.what}</option>)}
            </select>
            {e.callProvider && <span className="small err-text">{e.callProvider}</span>}
          </div>
          <F name="callScriptUrl" label="Ссылка на скрипт сервиса" hint="Из кабинета сервиса: «Установка на сайт» → адрес из src (https://…)" cfg={cfg} err={e.callScriptUrl} placeholder="https://…" />
        </div>
      </section>

      <SaveBar dirty={dirty} pending={pending} />
    </form>
  );
}
