"use client";
import { usePathname } from "next/navigation";
import { isHomePath } from "@/lib/private-path";

/** Ряд разделов: на главной — крупные плитки, на внутренних страницах — одна строка, чтобы шины были видны сразу */
export function SecNav({ children }: { children: React.ReactNode }) {
  return <nav className={`secbar${isHomePath(usePathname()) ? "" : " secbar-line"}`} aria-label="Разделы">{children}</nav>;
}
/** Только на главной: на внутренних страницах жёлтая кнопка — это «В корзину», а «Адреса точек» есть в строке разделов */
export function HomeOnly({ children }: { children: React.ReactNode }) {
  return isHomePath(usePathname()) ? <>{children}</> : null;
}
