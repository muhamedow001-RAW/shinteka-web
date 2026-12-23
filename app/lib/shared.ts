/**
 * Одно значение на весь процесс. Next собирает отдельные копии одного модуля для форм, API-ручек и фонового обмена,
 * поэтому обычная переменная модуля (очередь записи, блокировка, счётчик) у каждой копии своя: они не ждут друг друга
 * и затирают чужие изменения — новый заказ мог молча пропасть. Всё, что должно быть общим, держим в globalThis.
 */
export function shared<T extends object>(name: string, init: () => T): T {
  const g = globalThis as unknown as Record<symbol, T | undefined>;
  return (g[Symbol.for(`shinteka.${name}`)] ??= init());
}
