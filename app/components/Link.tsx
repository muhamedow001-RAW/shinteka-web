"use client";
import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Ссылка внутри сайта. Next сам заранее загружает каждую ссылку, попавшую на экран: на одной странице каталога это
 * около ста лишних запросов — трафик на телефоне и нагрузка на сервер. Здесь страница загружается заранее,
 * только когда к ссылке подвели курсор, коснулись её пальцем или перешли на неё клавишей Tab, — переход остаётся быстрым.
 */
export default function Link({ onMouseEnter, onTouchStart, onFocus, ...props }: ComponentProps<typeof NextLink>) {
  const [near, setNear] = useState(false);
  return (
    <NextLink
      {...props}
      prefetch={near ? null : false}
      onMouseEnter={(e) => { setNear(true); onMouseEnter?.(e); }}
      onTouchStart={(e) => { setNear(true); onTouchStart?.(e); }}
      onFocus={(e) => { setNear(true); onFocus?.(e); }}
    />
  );
}
