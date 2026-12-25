"use client";
import Image from "next/image";
import { useState } from "react";

/** Картинка материала 16:9. Фото шины могло не скачаться — тогда нейтральная схема, а не пустая рамка */
export default function ArticleImage({ src, alt, sizes, eager }: { src: string; alt: string; sizes: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  return <Image src={failed ? "/img/stati/razmer.webp" : src} alt={alt} width={1600} height={900} sizes={sizes} quality={75} loading={eager ? "eager" : "lazy"} className="art-img" onError={() => setFailed(true)} />;
}
