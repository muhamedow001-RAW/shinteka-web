"use client";
import Image from "next/image";
import { useState } from "react";

/** Фото шины из фида: если источник не ответил (медленный или пропавший файл) — показываем рисунок-заглушку, а не сломанную картинку */
export default function TirePhoto({ src, alt, size, optimize, fallback }: { src: string; alt: string; size: number; optimize: boolean; fallback: React.ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  if (optimize) return <Image src={src} alt={alt} width={size} height={size} sizes={`${size}px`} quality={75} className="tire-img tire-photo" onError={() => setFailed(true)} />;
  // eslint-disable-next-line @next/next/no-img-element -- внешние фото из фида с неразрешённого хоста — как есть
  return <img src={src} alt={alt} width={size} height={size} loading="lazy" decoding="async" className="tire-img tire-photo" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}
