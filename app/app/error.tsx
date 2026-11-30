"use client";
import Link from "next/link";
import { useEffect } from "react";

/** Код ошибки (digest) для поиска в логах сервера; текст ошибки пользователю не показываем */
const digestOf = (e: unknown) => (e instanceof Error && typeof (e as Error & { digest?: unknown }).digest === "string" ? (e as Error & { digest: string }).digest : "");

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = digestOf(error);
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="wrap section">
      <div className="panel stack" style={{ maxWidth: 720 }}>
        <h1>Что-то пошло не так</h1>
        <p className="muted">Страница не загрузилась. Попробуйте ещё раз — обычно это помогает. Если ошибка повторяется, позвоните нам и назовите код ниже.</p>
        {digest && <p className="caption">Код ошибки: {digest}</p>}
        <div className="row">
          <button className="btn btn-primary" type="button" onClick={() => retry()}>Попробовать ещё раз</button>
          <Link className="btn btn-quiet" href="/">На главную</Link>
        </div>
      </div>
    </div>
  );
}
