"use client";
import { setChoice } from "./CookieConsent";

/** Сбросить выбор по cookie — баннер покажется снова; счётчики перестанут грузиться после перезагрузки */
export default function CookieReset() {
  return (
    <button type="button" className="btn btn-quiet btn-sm" onClick={() => { setChoice(null); window.location.reload(); }}>
      Изменить выбор по cookie
    </button>
  );
}
