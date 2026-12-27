import { pageTexts } from "@/lib/texts/render";

/**
 * «Перезвоните мне» — открывает общее окно заявки (components/CallbackRoot). Серверный компонент:
 * клик ловит CallbackRoot по атрибуту data-callback.
 */
export default async function CallbackButton({ variant = "link", label, className = "" }: { variant?: "link" | "quiet" | "primary"; label?: string; className?: string }) {
  const cls = variant === "link" ? "cb-link" : `btn btn-${variant}`;
  return (
    <button type="button" data-callback className={`${cls} ${className}`.trim()} aria-haspopup="dialog">
      {label ?? (await pageTexts("obshee")).s("words.cb")}
    </button>
  );
}
