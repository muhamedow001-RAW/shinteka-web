import Image from "next/image";

const HOSTS = (process.env.NEXT_PUBLIC_IMG_HOSTS ?? "").split(" ").filter(Boolean);
const optimizable = (src: string) => {
  try {
    const u = new URL(src);
    return u.protocol === "https:" && HOSTS.some((h) => {
      const host = h.replace(/^https:\/\//, "");
      return host.startsWith("*.") ? u.hostname.endsWith(host.slice(1)) : u.hostname === host;
    });
  } catch { return false; }
};

// Заглушка фото шины (фото придут из Tires Sync). Рисунок протектора меняется от seed.
export default function TireImage({ seed, season, size = 160, src, alt = "Фото шины" }: { seed: string; season: string; size?: number; src?: string; alt?: string }) {
  // фото с разрешённого хоста — через next/image: сжатие, AVIF/WebP, нужный размер под экран
  if (src && optimizable(src)) return <Image src={src} alt={alt} width={size} height={size} sizes={`${size}px`} quality={75} className="tire-img tire-photo" />;
  // eslint-disable-next-line @next/next/no-img-element -- внешние фото из фида с неразрешённого хоста — как есть
  if (src) return <img src={src} alt={alt} width={size} height={size} loading="lazy" decoding="async" className="tire-img tire-photo" referrerPolicy="no-referrer" />;
  const n = [...seed].reduce((a, c) => a + c.charCodeAt(0), 0);
  const dash = season === "winter" ? `${4 + (n % 4)} ${2 + (n % 3)}` : `${8 + (n % 5)} 3`;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className="tire-img" role="img" aria-label="Фото шины">
      <circle cx="60" cy="60" r="54" fill="#2B333B" />
      <circle cx="60" cy="60" r="54" fill="none" stroke="#1F2933" strokeWidth="10" strokeDasharray={dash} />
      <circle cx="60" cy="60" r="44" fill="none" stroke="#3E4C59" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="30" fill="#CBD2D9" />
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={60 + 18 * Math.cos((a * Math.PI) / 180)} cy={60 + 18 * Math.sin((a * Math.PI) / 180)} r="4" fill="#9AA5B1" />
      ))}
      <circle cx="60" cy="60" r="7" fill="#7B8794" />
    </svg>
  );
}
