"use client";
import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { isPrivatePath } from "@/lib/private-path";
import { CONSENT_KEY } from "@/lib/legal";

type Choice = "all" | "necessary" | null;
const EVT = "shinteka-consent";

function readChoice(): Choice {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "all" || v === "necessary" ? v : null;
  } catch {
    return null;
  }
}
export function setChoice(v: Choice) {
  try {
    if (v) localStorage.setItem(CONSENT_KEY, v);
    else localStorage.removeItem(CONSENT_KEY);
  } catch {}
  window.dispatchEvent(new Event(EVT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener("storage", cb);
  };
};
/** [выбор, готово]: на сервере выбора нет — баннер не рисуем, чтобы не мигал до чтения localStorage */
function useChoice(): [Choice, boolean] {
  const c = useSyncExternalStore(subscribe, readChoice, () => null);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return [c, ready];
}

/** Счётчики и колтрекинг — только после «Принять» (152-ФЗ: согласие до сбора данных) */
export function ConsentGate({ children }: { children: React.ReactNode }) {
  const [c] = useChoice();
  const path = usePathname();
  // страница заказа открывается по личной ссылке — счётчикам её адрес не отдаём
  if (isPrivatePath(path)) return null;
  return c === "all" ? <>{children}</> : null;
}

/** Баннер внизу экрана; показывается, только если подключены счётчики и выбор ещё не сделан */
export default function CookieBanner() {
  const [c, ready] = useChoice();
  if (!ready || c) return null;
  return (
    <div className="cookie-bar" role="dialog" aria-label="Cookie">
      <p className="small">
        Мы используем cookie: нужные для работы сайта — всегда, для статистики посещений — с вашего согласия. Подробнее — в <Link href="/politika/">политике обработки данных</Link>.
      </p>
      <div className="row">
        <button className="btn btn-quiet btn-sm" onClick={() => setChoice("necessary")}>Только нужные</button>
        <button className="btn btn-primary btn-sm" onClick={() => setChoice("all")}>Принять</button>
      </div>
    </div>
  );
}
