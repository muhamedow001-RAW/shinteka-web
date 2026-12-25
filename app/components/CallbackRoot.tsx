"use client";
import Link from "@/components/Link";
import { useActionState, useEffect, useRef, useState } from "react";
import { createCallback, type CallbackState } from "@/app/callback-actions";
import { CALLBACK_WHEN, WORK_HOURS, isNight } from "@/lib/callbacks";

/**
 * Одно окно на весь сайт (владелец 07.12):
 *  — кнопки с атрибутом data-callback открывают форму «Перезвоните мне»;
 *  — с 22:00 до 9:00 по Москве любой tel:-номер на сайте не набирается: вместо звонка — «Сейчас поздно» и та же форма.
 * Кнопки могут быть серверными компонентами — клики ловим здесь, делегированием.
 */
export default function CallbackRoot() {
  const ref = useRef<HTMLDialogElement>(null);
  const [night, setNight] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    const open = (atNight: boolean) => {
      setNight(atNight);
      setRound((r) => r + 1);
      const d = ref.current;
      if (!d) return;
      d.showModal();
      // окно открывается с начала: заголовок и крестик видны, клавиатура телефона сама не выезжает
      requestAnimationFrame(() => { d.scrollTop = 0; (d.querySelector(".cb-x") as HTMLElement | null)?.focus({ preventScroll: true }); });
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t?.closest) return;
      if (t.closest("[data-callback]")) { e.preventDefault(); open(isNight()); return; }
      const tel = t.closest('a[href^="tel:"]');
      if (tel && !tel.closest("[data-allow-night]") && isNight()) { e.preventDefault(); open(true); }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const close = () => ref.current?.close();
  return (
    <dialog ref={ref} className="cb-dlg" aria-labelledby="cb-title" onClick={(e) => { if (e.target === ref.current) close(); }}>
      <button type="button" className="cb-x" onClick={close} aria-label="Закрыть">×</button>
      {round > 0 && <CallbackForm key={round} night={night} onDone={close} />}
    </dialog>
  );
}

function Moon() {
  // тонкая линия, без персонажа: полумесяц и две точки-звезды
  return (
    <svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M31 9.5A15 15 0 1 0 38.5 30 12 12 0 0 1 31 9.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="38" cy="12" r="1.3" fill="currentColor" />
      <circle cx="42.5" cy="20" r="0.9" fill="currentColor" />
    </svg>
  );
}

function CallbackForm({ night, onDone }: { night: boolean; onDone: () => void }) {
  const [st, action, pending] = useActionState<CallbackState, FormData>(createCallback, { ok: false, message: "" });
  const e = st.errors ?? {};
  if (st.ok)
    return (
      <div className="cb-body" role="status">
        <span className="cb-ok" aria-hidden="true">✓</span>
        <h2 id="cb-title" className="h3">Спасибо!</h2>
        <p className="muted">{st.message}</p>
        <button type="button" className="btn btn-quiet" onClick={onDone}>Закрыть</button>
      </div>
    );
  return (
    <form action={action} className="cb-body">
      {night ? (
        <div className="cb-night">
          <span className="cb-moon"><Moon /></span>
          <h2 id="cb-title" className="h3">Сейчас поздно для звонка</h2>
          <p>Мы на связи {WORK_HOURS}. Оставьте номер — перезвоним утром, после 9:00.</p>
        </div>
      ) : (
        <>
          <h2 id="cb-title" className="h3">Перезвоним вам</h2>
          <p className="muted small">Оставьте номер — менеджер позвонит в рабочее время, {WORK_HOURS}.</p>
        </>
      )}
      <div className={`field${e.phone ? " err" : ""}`}>
        <label htmlFor="cb-phone">Телефон</label>
        <input id="cb-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={30} placeholder="+7 900 000-00-00" />
        {e.phone && <span className="small err-text">{e.phone}</span>}
      </div>
      <div className="field">
        <label htmlFor="cb-name">Как к вам обращаться <span className="muted small">— необязательно</span></label>
        <input id="cb-name" name="name" autoComplete="given-name" maxLength={60} />
      </div>
      <div className="field">
        <label htmlFor="cb-q">Что хотели уточнить? <span className="muted small">— необязательно</span></label>
        <textarea id="cb-q" name="comment" maxLength={500} rows={3} placeholder="Например: размер для моей машины, наличие на точке, цена монтажа. Подготовимся и перезвоним с ответом." />
      </div>
      <fieldset className="field cb-when">
        <legend>Когда удобно</legend>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {Object.entries(CALLBACK_WHEN).map(([k, label]) => (
            <label key={k} className="chip-radio"><input type="radio" name="when" value={k} defaultChecked={k === (night ? "morning" : "asap")} /> {label}</label>
          ))}
        </div>
      </fieldset>
      <input type="hidden" name="page" value={typeof window === "undefined" ? "" : window.location.pathname} />
      <input name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
      <label className="cb-consent small">
        <input type="checkbox" name="consent" required />
        <span>Согласен на <Link href="/soglasie/" target="_blank">обработку персональных данных</Link></span>
      </label>
      {e.consent && <span className="small err-text">{e.consent}</span>}
      <button className="btn btn-primary" disabled={pending}>{pending ? "Отправляем…" : "Жду звонка"}</button>
      {st.message && !st.ok && <span role="status" className="small err-text">{st.message}</span>}
    </form>
  );
}
