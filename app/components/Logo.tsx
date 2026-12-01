/** Логотип 1 (v3-strict): «Ш» — три канавки протектора на графитовой плашке + «интека» шрифтом сайта. Inline SVG — без внешнего шрифта в файле. */
export const ShMark = ({ size = 28, color = "#F2B705" }: { size?: number; color?: string }) => (
  <svg width={size} height={(size * 66) / 62} viewBox="0 0 62 66" fill={color} aria-hidden="true">
    <polygon points="0,5 13,0 13,66 0,66" /><polygon points="24.5,0 37.5,5 37.5,66 24.5,66" /><polygon points="49,5 62,0 62,66 49,66" /><rect x="0" y="55" width="62" height="11" />
  </svg>
);

export default function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className={`logo${compact ? " logo-c" : ""}`}>
      <span className="logo-sh"><ShMark size={22} /></span>
      {!compact && <span className="logo-word">интека</span>}
    </span>
  );
}
