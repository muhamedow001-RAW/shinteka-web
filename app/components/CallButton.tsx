import { contacts } from "@/lib/contacts";
import { pageTexts } from "@/lib/texts/render";

/**
 * «Позвонить» вместо номера в тексте (владелец 03.12): не навязываем звонок и не пестрим цифрами —
 * номер виден в шапке, подвале и «Контактах», а здесь — кнопка со значком трубки.
 */
export default async function CallButton({ variant = "quiet", label: own }: { variant?: "primary" | "quiet" | "link"; label?: string }) {
  const { phone, phoneHref } = await contacts();
  const label = own ?? (await pageTexts("obshee")).s("words.call");
  const cls = variant === "link" ? "call-link" : `btn btn-${variant} call-btn`;
  return (
    <a href={phoneHref} className={cls} aria-label={`${label}: ${phone}`}>
      <span className="call-ic" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
        </svg>
      </span>
      {label}
    </a>
  );
}
