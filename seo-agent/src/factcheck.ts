// Факт-чек материала вторым проходом Claude с веб-поиском: каждое проверяемое утверждение
// (нормы, сроки, цифры, история брендов) сверяется с источниками в интернете.
// Итог — одна автопроверка «Факт-чек»: есть серьёзные ошибки или неподтверждённые факты → материал не публикуется.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { blocksText, type AgentDraft, type Check } from "./site.ts";
import { MODEL, classifyApiError } from "./generate.ts";

export const FactIssue = z.object({
  claim: z.string(),
  problem: z.string(),
  severity: z.enum(["high", "low"]),
  source: z.string().optional(),
});
export const FactReport = z.object({
  verdict: z.enum(["ok", "fix"]),
  issues: z.array(FactIssue),
  checkedClaims: z.number().int().min(0),
});
export type FactReportT = z.infer<typeof FactReport>;

export const FACT_SYSTEM = `Ты — фактчекер интернет-магазина шин в России. Проверяешь материал перед публикацией.
Найди в тексте все проверяемые утверждения: нормы и законы РФ и ЕАЭС (ТР ТС 018/2011, ПДД, КоАП, ЗоЗПП, закон о рекламе), сроки, цифры, технические параметры, история и страна брендов.
Каждое сверь с первоисточником через веб-поиск (официальные тексты законов, ГОСТ, сайты производителей, consultant.ru, garant.ru, pravo.gov.ru, eec.eaeunion.org). Факты о компаниях, владельцах брендов и заводах можно подтверждать отраслевыми изданиями autonews.ru, kolesa.ru, zr.ru; нормы, сроки и цифры — только первоисточниками.
Также проверь, что указанные в материале источники существуют и подтверждают сказанное.
severity "high": неверный факт, неверная норма или сумма штрафа, выдуманный источник, утверждение, которое нельзя подтвердить; нарушение закона о рекламе (превосходные степени без доказательств), чужой текст.
severity "low": неточная формулировка, стоит уточнить.
Ответь ТОЛЬКО JSON без пояснений вокруг: {"verdict":"ok"|"fix","issues":[{"claim":"…","problem":"…","severity":"high"|"low","source":"ссылка"}],"checkedClaims":N}.
verdict "ok" — только если нет ни одной проблемы severity "high".`;

export function factPrompt(d: AgentDraft): string {
  const sources = (d.sources ?? []).map((s) => `- ${s.title}${s.url ? ` (${s.url})` : ""}`).join("\n") || "- не указаны";
  return `Заголовок: ${d.h1}
${d.answer ? `Короткий ответ: ${d.answer}\n` : ""}
Текст:
${blocksText(d.blocks)}

Источники в материале:
${sources}`;
}

/** Достать JSON из последнего текстового блока ответа */
export function parseReport(text: string): FactReportT | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const r = FactReport.safeParse(JSON.parse(m[0]));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

export function reportToCheck(r: FactReportT | null): Check {
  if (!r) return { name: "Факт-чек по источникам", ok: false, note: "фактчекер не вернул отчёт — проверить вручную" };
  const high = r.issues.filter((i) => i.severity === "high");
  const low = r.issues.filter((i) => i.severity === "low");
  const ok = r.verdict === "ok" && high.length === 0;
  const list = (xs: typeof r.issues) => xs.map((i) => `«${i.claim}» — ${i.problem}${i.source ? ` (${i.source})` : ""}`).join("; ");
  return {
    name: "Факт-чек по источникам",
    ok,
    note: [`проверено утверждений: ${r.checkedClaims}`, high.length ? `ошибки: ${list(high)}` : "", low.length ? `уточнить: ${list(low)}` : ""].filter(Boolean).join(". "),
  };
}

export async function factCheck(d: AgentDraft, client = new Anthropic()): Promise<{ check: Check; usage?: { input: number; output: number } }> {
  try {
    const runner = client.beta.messages.toolRunner({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      system: FACT_SYSTEM,
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 8 }],
      messages: [{ role: "user", content: factPrompt(d) }],
      max_iterations: 6,
    });
    const msg = await runner.runUntilDone();
    if (msg.stop_reason !== "end_turn") return { check: { name: "Факт-чек по источникам", ok: false, note: `фактчекер не закончил (${msg.stop_reason}) — проверить вручную` } };
    const text = msg.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n");
    return { check: reportToCheck(parseReport(text)), usage: { input: msg.usage.input_tokens, output: msg.usage.output_tokens } };
  } catch (e) {
    const err = classifyApiError(e);
    return { check: { name: "Факт-чек по источникам", ok: false, note: `не выполнен: ${err.message}` } };
  }
}
