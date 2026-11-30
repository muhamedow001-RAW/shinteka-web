"use client";
import "./globals.css";

/** Код ошибки (digest) для поиска в логах; текст ошибки пользователю не показываем */
const digestOf = (e: unknown) => (e instanceof Error && typeof (e as Error & { digest?: unknown }).digest === "string" ? (e as Error & { digest: string }).digest : "");

// Ошибка в корневом layout: свой <html>/<body>, без шапки и футера
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = digestOf(error);
  return (
    <html lang="ru">
      <body>
        <title>Ошибка — Шинтека</title>
        <main className="wrap section">
          <div className="panel stack" style={{ maxWidth: 720 }}>
            <h1>Сайт временно недоступен</h1>
            <p className="muted">Попробуйте обновить страницу через минуту. Если не помогает — позвоните нам и назовите код ниже.</p>
            {digest && <p className="caption">Код ошибки: {digest}</p>}
            <div className="row">
              <button className="btn btn-primary" type="button" onClick={() => retry()}>Обновить</button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- после сбоя layout нужна полная перезагрузка */}
              <a className="btn btn-quiet" href="/">На главную</a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
