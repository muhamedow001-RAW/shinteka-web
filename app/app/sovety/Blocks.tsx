import Image from "next/image";
import type { Block } from "@/lib/content";
import s from "./sovety.module.css";

// Рендер статьи только через React: текст экранируется, HTML из данных не исполняется (защита от XSS).
export default function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.type) {
          case "p":
            return <p key={i}>{b.text}</p>;
          case "h2":
            return <h2 key={i}>{b.text}</h2>;
          case "ul":
            return (
              <ul key={i}>
                {b.items.map((it, j) => <li key={j}>{it}</li>)}
              </ul>
            );
          case "tip":
            return (
              <aside key={i} className={s.tip} aria-label="Совет">
                <Image src="/brand/owl.svg" alt="" width={72} height={72} />
                <div>
                  <b>Сова Тека советует</b>
                  <p>{b.text}</p>
                </div>
              </aside>
            );
          case "faq":
            return (
              <section key={i} className={s.faq} aria-labelledby={`faq-${i}`}>
                <h2 id={`faq-${i}`}>Частые вопросы</h2>
                {b.items.map((f, j) => (
                  <details key={j} className="faq">
                    <summary>{f.q}</summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </section>
            );
          default:
            return null; // неизвестный тип блока не показываем
        }
      })}
    </>
  );
}

/** Все вопросы-ответы статьи — для FAQPage JSON-LD */
export const faqItems = (blocks: Block[]) => blocks.flatMap((b) => (b.type === "faq" ? b.items : []));
