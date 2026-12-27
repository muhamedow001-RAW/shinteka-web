import { Fragment, type ReactNode } from "react";
import Link from "@/components/Link";
import type { Token } from "@/lib/texts/markup";

/** Пустая строка внутри одного абзаца, ячейки или плитки — видимый отступ */
const lines = (s: string): ReactNode => s.split(/\n{2,}/).map((x, i) => <Fragment key={i}>{i > 0 && <><br /><br /></>}{x}</Fragment>);

/** Куски текста → элементы React. Только текст, <b> и ссылка с проверенным адресом */
export default function Rich({ tokens }: { tokens: Token[] }): ReactNode {
  return tokens.map((x, i) => {
    if (x.t === "text") return <Fragment key={i}>{x.s.includes("\n\n") ? lines(x.s) : x.s}</Fragment>;
    if (x.t === "b") return <b key={i}><Rich tokens={x.c} /></b>;
    if (/^[/#]/.test(x.href)) return <Link key={i} href={x.href}><Rich tokens={x.c} /></Link>;
    return <a key={i} href={x.href} {...(x.href.startsWith("https:") ? { target: "_blank", rel: "noopener" } : {})}><Rich tokens={x.c} /></a>;
  });
}
