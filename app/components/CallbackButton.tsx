/**
 * «Перезвоните мне» — открывает общее окно заявки (components/CallbackRoot). Серверный компонент:
 * клик ловит CallbackRoot по атрибуту data-callback.
 */
export default function CallbackButton({ variant = "link", label = "Перезвоните мне", className = "" }: { variant?: "link" | "quiet" | "primary"; label?: string; className?: string }) {
  const cls = variant === "link" ? "cb-link" : `btn btn-${variant}`;
  return (
    <button type="button" data-callback className={`${cls} ${className}`.trim()} aria-haspopup="dialog">
      {label}
    </button>
  );
}
