// Генерация статьи через Claude API (официальный SDK) со структурированным выводом под схему блоков.
// Ключ: ANTHROPIC_API_KEY (или ANTHROPIC_AUTH_TOKEN / профиль `ant auth login`) — в код не вписываем.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { AgentDraft, Article } from "./site.ts";
import { brandsInStock, sizesList, articlePath } from "./site.ts";
import { LIMITS } from "./checks.ts";
import type { Topic } from "./topics.ts";

export const MODEL = "claude-opus-5-5";
/** Серверный фолбэк при отказе модели (beta). Выключить: SEO_AGENT_FALLBACK=0 или флаг --no-fallback */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";

const BlockOut = z.discriminatedUnion("type", [
  z.object({ type: z.literal("p"), text: z.string().describe("Абзац обычного текста, без разметки") }),
  z.object({ type: z.literal("h2"), text: z.string().describe("Подзаголовок раздела") }),
  z.object({ type: z.literal("ul"), items: z.array(z.string()).describe("Пункты списка") }),
  z.object({ type: z.literal("ol"), items: z.array(z.string()).describe("Нумерованные шаги «как сделать», 3–8 шагов") }),
  z.object({
    type: z.literal("table"),
    caption: z.string().describe("Подпись таблицы"),
    head: z.array(z.string()).describe("Заголовки столбцов, 2–4"),
    rows: z.array(z.array(z.string())).describe("Строки; в каждой столько ячеек, сколько заголовков"),
  }),
  z.object({ type: z.literal("faq"), items: z.array(z.object({ q: z.string(), a: z.string() })).describe("Вопросы и ответы, 3–6 штук; один блок в конце статьи") }),
  z.object({ type: z.literal("tip"), text: z.string().describe("Короткий практический совет мастера, 1–3 предложения") }),
]);

export const ArticleOut = z.object({
  slug: z.string().describe("Латиница, дефисы"),
  title: z.string().describe(`SEO title, не длиннее ${LIMITS.titleMax} знаков, с ключом`),
  description: z.string().describe(`Meta description ${LIMITS.descMin}–${LIMITS.descMax} знаков`),
  h1: z.string().describe("Заголовок H1 с ключом"),
  keywords: z.array(z.string()).describe("3–6 поисковых запросов"),
  blocks: z.array(BlockOut),
  relatedLinks: z.array(z.object({ href: z.string(), label: z.string() })).describe("2–5 ссылок ТОЛЬКО из списка разрешённых путей"),
  answer: z.string().describe("Короткий прямой ответ 1–3 предложения (до 350 знаков), понятный без остального текста. Для рубрики «Вопросы» обязателен; для остальных — краткое резюме"),
  sources: z.array(z.object({ title: z.string().describe("Точное название документа или страницы"), url: z.string().describe("https-ссылка на первоисточник или пустая строка") }))
    .describe("Первоисточники фактов: закон, ГОСТ, техрегламент, сайт производителя. Обязательно, если в тексте есть нормы, сроки, цифры"),
  shop: z.object({
    label: z.string().describe("Заголовок подборки, например «Зимние шины в наличии»"),
    season: z.enum(["winter", "summer", "allseason", "any"]),
    studded: z.enum(["yes", "no", "any"]),
  }).describe("Подборка шин из каталога под тему — переход к покупке"),
});
export type ArticleOutT = z.infer<typeof ArticleOut>;

// Стабильный системный промпт — кэшируется (не вставлять сюда даты и изменчивые данные).
export const SYSTEM = `Ты — редактор интернет-магазина шин «Шинтека» (Санкт-Петербург и Ленобласть, свои точки шиномонтажа: Юнона, Руставели, Янино).
Тон бренда: надёжный и экспертный, спокойный, по делу, на «вы». Без восклицаний, без канцелярита, без «воды».

Жёсткие правила фактов:
- Пиши только общеизвестные и проверяемые вещи: устройство шин, маркировку, правила эксплуатации, рекомендации производителей в общем виде.
- Закон: ТР ТС 018/2011 — в декабре, январе и феврале обязательны зимние шины (маркировка M+S или снежинка на фоне горы) на всех колёсах; в июне, июле и августе запрещены шипованные шины; регион может продлить зимний период. Остаточный протектор: зимние — не менее 4 мм, летние легковые — не менее 1,6 мм. Номера пунктов и размеры штрафов не указывай.
- НЕЛЬЗЯ: выдуманные проценты, цифры продаж, рейтинги, результаты тестов, награды, «по данным исследований»; «лучшие в городе», «№1», «гарантия 100%», «самые низкие цены», абсолютные обещания. Знак процента не используй вовсе.
- НЕЛЬЗЯ упоминать конкурентов, другие магазины, маркетплейсы и сети шиномонтажа.
- Бренды шин и размеры упоминай только из переданного списка каталога. Исключение — прежние имена и владельцы наших брендов, по ним ищут: Nokian Tyres и Hakkapeliitta (теперь Ikon Tyres, линейки Autograph и Character), Continental (Gislaved, завод в Калуге), Matador (Torero). Их можно называть в контексте истории и переименований, со ссылкой на источник, но не обещать, что они есть в продаже. Цены на шины не называй.
- О магазине говори только подтверждённое владельцем (больше ничего не обещай): шиномонтаж в день покупки; на каждой точке (Юнона, Руставели, Янино) выдача заказов и монтаж; монтаж своих шин — по той же цене; оплата при получении; доставка по СПб и Ленобласти; точки работают ежедневно с 9:00 до 20:00, машины обслуживаются в порядке живой очереди (онлайн-записи нет — не предлагай записаться онлайн и не ставь ссылку /zapis/); цена монтажа — за комплект из 4 колёс. Заказ со склада готовим к выдаче 1–2 дня и бесплатно привозим на выбранную точку; когда готов — придёт уведомление или позвонит менеджер. Про год производства у нас — только так: «На нашем складе более десятка тысяч шин, они не залёживаются, поэтому даты производства, как правило, свежие». НЕ пиши, что балансировка/ниппели включены, «без доплат», что год производства указан в карточке или сообщаем его до оплаты, про сроки работ и очереди.

Формат:
- Статья — массив блоков: p (абзац), h2 (подзаголовок), ul (список), ol (нумерованные шаги — для вопросов «как сделать»), table (таблица — для сравнений и значений: размеры, индексы, сроки, цены монтажа), tip (совет мастера, 1–2 раза за статью), faq (один блок в конце, 3–6 вопросов; в рубрике «Вопросы» — 0–4 смежных вопроса).
- Только чистый текст: никакого HTML, markdown, звёздочек, решёток, ссылок в тексте. Ссылки — только в relatedLinks и только из списка разрешённых путей.
- Объём — по рубрике (ниже), не меньше ${LIMITS.minH2} блоков h2.
- title не длиннее ${LIMITS.titleMax} знаков, description ${LIMITS.descMin}–${LIMITS.descMax} знаков; ключ темы — в title и h1.
- Пиши для жителя Петербурга: климат с оттепелями и гололёдом, КАД, Ленобласть, сезонные очереди на шиномонтаж.

Рубрики (какая — сказано в задании):
- «Вопросы и ответы»: H1 — сам вопрос, как его задают в поиске, со знаком вопроса. answer — прямой ответ в 1–3 предложениях, первым словом «Да», «Нет» или сутью; без вступлений. Дальше 2–4 раздела h2 с подробностями. Объём основного текста 1500–6000 знаков. Это ответ, который поисковик и голосовой помощник могут зачитать целиком.
  Под быстрые ответы Яндекса и Google: сразу после первого h2 — то, что поисковик вынесет в выдачу: для «как сделать» — блок ol с шагами, для значений и сравнений — table, для «какие бывают» — ul. Подзаголовки h2 формулируй как смежные вопросы, которые задают в поиске («Чем опасно…?», «Сколько стоит…?»), и отвечай под ними первым же предложением.
- «Блог»: разбор или практика для водителя Петербурга (сезон, дороги, выбор, уход, частые ошибки). Не выдавай себя за конкретного человека и не придумывай личный опыт, отзывы, истории клиентов. Объём 3000–9000 знаков.
- «Советы»: подробный гайд.

Источники и законы РФ:
- Каждая норма, срок, цифра или факт о бренде — с первоисточником в sources (официальный текст закона, ГОСТ, техрегламент, сайт производителя). Факты о компаниях, владельцах брендов и заводах можно подтверждать и отраслевыми изданиями autonews.ru, kolesa.ru, zr.ru; нормы, сроки и цифры — только первоисточниками. Не выдумывай ссылки: если не знаешь точный адрес — пустая строка в url и точное название документа.
- Закон о рекламе (38-ФЗ): никаких превосходных степеней и сравнений («лучший», «самый надёжный», «лидер») без доказательств.
- Авторское право: темы можно брать из частых вопросов водителей (форумы, отзывы), но текст — только свой, без пересказа чужих статей близко к тексту и без цитат.
- Новости отрасли (громкие новости из крупных изданий — autonews.ru, kolesa.ru, zr.ru): пересказывай факты своими словами (сообщения о событиях и фактах не охраняются авторским правом, ГК РФ ст. 1259 п. 6), не копируй текст, фото и таблицы; короткая цитата — только в кавычках с именем автора и изданием (ст. 1274). В sources для новости — издание, автор (если указан), дата и ссылка: «Колёса.ру, Имя Фамилия: заголовок (ДД.ММ.ГГГГ)».
- Персональные данные: не упоминай реальных людей, ники, номера машин.

Переход к покупке: в shop укажи подборку шин под тему (сезон и шипы); если тема не про выбор шин — season "any".`;

export interface GenContext {
  paths: Map<string, string>;
  existing: Article[];
  mountingPrice: Record<number, number>;
  fallback: boolean;
}

export function buildPrompt(topic: Topic, ctx: GenContext): string {
  const links = Array.from(ctx.paths.entries()).map(([href, label]) => `${href} — ${label}`).join("\n");
  const sizes = sizesList().map((s) => `${s.width}/${s.profile} R${s.diameter}`).join(", ");
  const brands = brandsInStock().map((b) => b.name).join(", ");
  const prices = Object.entries(ctx.mountingPrice).map(([d, p]) => `R${d} — ${p} ₽`).join(", ");
  const titles = ctx.existing.map((a) => `- ${a.h1} (${articlePath(a)})`).join("\n");
  const rubric = topic.section === "voprosy" ? "«Вопросы и ответы»" : topic.section === "blog" ? "«Блог»" : "«Советы»";
  return `Напиши материал для рубрики ${rubric}${topic.category ? ` (тема: ${topic.category === "diski" ? "диски" : topic.category === "shinomontazh" ? "шиномонтаж" : "шины"})` : ""}.

Тема: ${topic.title}
Главный ключ: ${topic.keyword}
Угол подачи: ${topic.angle || "на твоё усмотрение, практично"}${topic.questions?.length ? `
Вопросы, которые реально задают в поиске (закрой их подзаголовками h2 и в faq, своими словами):
${topic.questions.map((q) => `- ${q}`).join("\n")}` : ""}
slug: ${topic.slug}
Желательные ссылки: ${topic.links.join(", ") || "подбери сам из списка"}

Уже есть статьи (не повторяй их, можно сослаться через relatedLinks):
${titles || "- нет"}

Бренды в каталоге: ${brands}
Размеры в каталоге: ${sizes}
Шиномонтаж, цена за комплект 4 колёс: ${prices}

Разрешённые пути для relatedLinks (других не бывает):
${links}`;
}

export class GenerationError extends Error {
  constructor(public kind: "refusal" | "max_tokens" | "parse" | "api", message: string, public retryable = false) {
    super(message);
  }
}

export interface GenResult {
  draft: AgentDraft;
  model: string;
  usage: { input: number; output: number; cacheRead: number };
  fallbackUsed: boolean;
}

export async function generateArticle(topic: Topic, ctx: GenContext, client = new Anthropic()): Promise<GenResult> {
  const base = {
    model: MODEL,
    max_tokens: 64000,
    thinking: { type: "adaptive" as const },
    output_config: { effort: "high" as const, format: betaZodOutputFormat(ArticleOut) },
    system: [{ type: "text" as const, text: SYSTEM, cache_control: { type: "ephemeral" as const } }],
    messages: [{ role: "user" as const, content: buildPrompt(topic, ctx) }],
  };
  // Длинный вывод — только стримингом; finalMessage() собирает итог и parsed_output
  const stream = ctx.fallback
    ? client.beta.messages.stream({ ...base, betas: [FALLBACK_BETA], fallbacks: "default" })
    : client.beta.messages.stream(base);

  let msg;
  try {
    msg = await stream.finalMessage();
  } catch (e) {
    throw classifyApiError(e);
  }

  // stop_reason проверяем ДО чтения контента
  if (msg.stop_reason === "refusal") {
    const d = msg.stop_details;
    throw new GenerationError("refusal", `Модель отказалась${d?.category ? ` (категория ${d.category})` : ""}${d?.explanation ? `: ${d.explanation}` : ""}`);
  }
  if (msg.stop_reason === "max_tokens") throw new GenerationError("max_tokens", "Ответ обрезан по max_tokens — статья неполная, не сохраняем", true);

  const out = msg.parsed_output;
  if (!out) throw new GenerationError("parse", "Структурированный ответ не распознан по схеме", true);

  const fallbackUsed = (msg.usage.iterations ?? []).some((it) => it.type === "fallback_message");
  return {
    draft: toDraft(out, topic), // slug держим из плана — так нет дублей и предсказуемые URL
    model: msg.model,
    usage: { input: msg.usage.input_tokens, output: msg.usage.output_tokens, cacheRead: msg.usage.cache_read_input_tokens ?? 0 },
    fallbackUsed,
  };
}

/** Ответ модели → черновик сайта: рубрика из плана, пустые поля убираем, подборка — в фильтр каталога */
export function toDraft(out: ArticleOutT, topic: Topic): AgentDraft {
  const { answer, sources, shop, ...rest } = out;
  const season = shop.season === "any" ? undefined : shop.season;
  const studded = shop.studded === "any" || season !== "winter" ? undefined : shop.studded === "yes";
  return {
    ...rest,
    slug: topic.slug,
    section: topic.section,
    ...(topic.category ? { category: topic.category } : {}),
    ...(answer.trim() ? { answer: answer.trim() } : {}),
    ...(sources.length ? { sources: sources.map((s) => (s.url.trim() ? { title: s.title.trim(), url: s.url.trim() } : { title: s.title.trim() })) } : {}),
    shop: { label: shop.label.trim() || "Подобрать шины", ...(season ? { season } : {}), ...(studded !== undefined ? { studded } : {}) },
  };
}

/** Ошибки SDK — по типам, от частного к общему (не по тексту сообщения) */
export function classifyApiError(e: unknown): GenerationError {
  if (e instanceof GenerationError) return e;
  if (e instanceof Anthropic.AuthenticationError) return new GenerationError("api", "Нет доступа к API: проверьте ANTHROPIC_API_KEY");
  if (e instanceof Anthropic.PermissionDeniedError) return new GenerationError("api", "Ключ не имеет прав на эту модель/функцию");
  if (e instanceof Anthropic.BadRequestError) return new GenerationError("api", `Некорректный запрос: ${e.message}`);
  if (e instanceof Anthropic.RateLimitError) return new GenerationError("api", "Лимит запросов — повторим позже", true);
  if (e instanceof Anthropic.OverloadedError) return new GenerationError("api", "API перегружен — повторим позже", true);
  if (e instanceof Anthropic.InternalServerError) return new GenerationError("api", `Ошибка сервера API ${e.status}`, true);
  if (e instanceof Anthropic.APIConnectionTimeoutError) return new GenerationError("api", "Таймаут соединения с API", true);
  if (e instanceof Anthropic.APIConnectionError) return new GenerationError("api", "Нет соединения с API", true);
  if (e instanceof Anthropic.APIError) return new GenerationError("api", `Ошибка API ${e.status}: ${e.message}`);
  return new GenerationError("api", e instanceof Error ? e.message : String(e));
}
