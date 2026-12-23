"use client";
import Image from "next/image";
import { useState } from "react";

/** Фото шины со своего адреса (/foto/…, сжатие через next/image). Пока грузится — контур колеса (CSS), не загрузилось — рисунок-заглушка */
export default function TirePhoto({ src, alt, size, fallback }: { src: string; alt: string; size: number; fallback: React.ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return <Image src={src} alt={alt} width={size} height={size} sizes={`${size}px`} quality={75} className="tire-img tire-photo" onError={() => setFailed(true)} />;
}
