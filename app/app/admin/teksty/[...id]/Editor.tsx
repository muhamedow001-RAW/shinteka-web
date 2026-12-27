"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { MAX_CUSTOM, MAX_ITEMS, canHide, fieldsOf, orderOf, sameValue, valueOf, type EditErrors } from "@/lib/texts/edit";
import { GLOBAL_VARS, type CustomBlock, type HistoryEntry, type PageDef, type PageEdit, type Value } from "@/lib/texts/types";
import SaveBar from "../../_shell/SaveBar";
import { useToast } from "../../_shell/toast";
import { useLeaveGuard } from "../../_shell/unsaved";
import { draftTexts, restoreTexts, saveTexts, type TextsResult } from "../actions";
import { FieldEditor, TextInput } from "./fields";

interface State { texts: Record<string, Value>; order: string[]; hidden: string[]; custom: CustomBlock[] }

/** Правка → то, что видно в полях: у каждого поля действующий текст */
const stateOf = (d: PageDef, e: PageEdit): State => ({
  texts: Object.fromEntries(fieldsOf(d).map(({ key, field }) => [key, valueOf(field, e, key)])),
  order: orderOf(d, e), hidden: [...(e.hidden ?? [])].sort(), custom: e.custom ?? [],
});
const when = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const domId = (key: string) => `tx-${key.replace(/[^\w-]/g, "-")}`;

export default function Editor({ def, edit, rev: rev0, history: history0, preview }: { def: PageDef; edit: PageEdit; rev: string; history: HistoryEntry[]; preview: boolean }) {
  const toast = useToast();
  const [st, setSt] = useState(() => stateOf(def, edit));
  const [saved, setSaved] = useState(() => JSON.stringify(st));
  const [rev, setRev] = useState(rev0);
  const [history, setHistory] = useState(history0);
  const [errors, setErrors] = useState<EditErrors>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<"edit" | "view">("edit");
  const [pending, start] = useTransition();
  const now = JSON.stringify(st);
  const dirty = now !== saved;
  useLeaveGuard(dirty);

  const run = (job: () => Promise<TextsResult>) => start(async () => {
    try {
      const r = await job();
      toast(r.message, r.ok ? "ok" : "error");
      setErrors(r.errors ?? {});
      if (r.errors) {
        const keys = Object.keys(r.errors);
        setTab("edit");
        setOpen((o) => ({ ...o, ...Object.fromEntries(keys.map((k) => [k.startsWith("custom.") ? k.slice(7) : k.slice(0, k.indexOf(".")), true])) }));
        setTimeout(() => document.getElementById(domId(keys[0]))?.scrollIntoView({ block: "center" }), 50);
      }
      if (r.ok && r.edit) {
        const next = stateOf(def, r.edit);
        setSt(next); setSaved(JSON.stringify(next)); setRev(r.rev ?? "0"); setHistory(r.history ?? []);
      }
    } catch {
      toast("Нет связи или закончился вход. Текст остался на экране: скопируйте его, обновите страницу и попробуйте ещё раз", "error");
    }
  });
  const restore = (id: string, q: string) => { if (confirm(dirty ? `${q}\n\nНесохранённые правки на экране пропадут.` : q)) run(() => restoreTexts(def.id, id, rev)); };

  const setText = useCallback((key: string, v: Value) => {
    setSt((s) => ({ ...s, texts: { ...s.texts, [key]: v } }));
    setErrors((e) => { if (!(key in e)) return e; const rest = { ...e }; delete rest[key]; return rest; });
  }, []);
  const toggle = (id: string) => setSt((s) => ({ ...s, hidden: s.hidden.includes(id) ? s.hidden.filter((x) => x !== id) : [...s.hidden, id].sort() }));
  const move = (id: string, by: number) => setSt((s) => {
    const o = [...s.order], i = o.indexOf(id), j = i + by;
    if (i < 0 || j < 0 || j >= o.length) return s;
    [o[i], o[j]] = [o[j], o[i]];
    return { ...s, order: o };
  });
  const setCustom = (id: string, p: Partial<CustomBlock>) => setSt((s) => ({ ...s, custom: s.custom.map((c) => (c.id === id ? { ...c, ...p } : c)) }));
  const addCustom = () => {
    const id = `t${Math.max(0, ...st.custom.map((c) => Number(c.id.slice(1))), ...history.flatMap((h) => (h.before.custom ?? []).map((c) => Number(c.id.slice(1))))) + 1}`;
    setSt((s) => ({ ...s, custom: [...s.custom, { id, title: "", text: "", label: "", href: "" }], order: [...s.order, id] }));
    setOpen((o) => ({ ...o, [id]: true }));
  };
  const dropCustom = (id: string) => { if (confirm("Удалить этот блок?")) setSt((s) => ({ ...s, custom: s.custom.filter((c) => c.id !== id), order: s.order.filter((x) => x !== id), hidden: s.hidden.filter((x) => x !== id) })); };

  // порядок в редакторе — как на странице: переставляемые блоки стоят вместе, на месте первого из них
  const rows = useMemo(() => {
    const ids = Object.keys(def.blocks);
    const first = ids.findIndex((b) => def.blocks[b].move);
    const fixed = (list: string[]) => list.filter((b) => !def.blocks[b].move);
    return first < 0 ? [...ids, ...st.order] : [...fixed(ids.slice(0, first)), ...st.order, ...fixed(ids.slice(first))];
  }, [def, st.order]);

  const changed = (block: string) => fieldsOf(def).filter((f) => f.block === block && !sameValue(st.texts[f.key], f.field.def)).length;

  return (
    <div className={`tx${preview ? "" : " tx-one"}`} data-tab={tab}>
      {preview && (
        <div className="tx-tabs" role="group" aria-label="Что показать">
          <button type="button" className={`chip${tab === "edit" ? " on" : ""}`} aria-pressed={tab === "edit"} onClick={() => setTab("edit")}>Тексты</button>
          <button type="button" className={`chip${tab === "view" ? " on" : ""}`} aria-pressed={tab === "view"} onClick={() => setTab("view")}>Как будет на сайте</button>
        </div>
      )}
      <div className="tx-edit">
        <ol className="hb-list">
          {rows.map((id) => {
            const b = def.blocks[id], own = st.custom.find((c) => c.id === id);
            if (!b && !own) return null;
            const name = b ? b.name : own?.title || "Свой блок";
            const off = st.hidden.includes(id), isOpen = open[id] ?? false, pos = st.order.indexOf(id), n = b ? changed(id) : 0;
            return (
              <li key={id} className={`hb${off ? " off" : ""}`} data-block={id}>
                <div className="hb-head">
                  <button type="button" className="tx-open" aria-expanded={isOpen} aria-controls={`body-${id}`} onClick={() => setOpen((o) => ({ ...o, [id]: !isOpen }))}>
                    <span className="tx-caret" aria-hidden="true">{isOpen ? "▾" : "▸"}</span><b>{name}</b>
                    {off && <span className="badge b-all">скрыт</span>}
                    {n > 0 && <span className="badge b-wait">изменён</span>}
                  </button>
                  {pos >= 0 && st.order.length > 1 && (
                    <span className="tx-move">
                      <button type="button" className="btn btn-quiet btn-sm" disabled={pending || pos === 0} onClick={() => move(id, -1)} aria-label={`Поднять блок «${name}»`}>↑</button>
                      <button type="button" className="btn btn-quiet btn-sm" disabled={pending || pos === st.order.length - 1} onClick={() => move(id, 1)} aria-label={`Опустить блок «${name}»`}>↓</button>
                    </span>
                  )}
                  {(own || canHide(def, id)) && <button type="button" className="btn btn-quiet btn-sm" disabled={pending} onClick={() => toggle(id)} aria-label={`${off ? "Показать" : "Скрыть"} блок «${name}»`}>{off ? "Показать" : "Скрыть"}</button>}
                </div>
                {isOpen && (
                  <fieldset className="hb-body tx-body" id={`body-${id}`} disabled={pending}>
                    {b?.note && <p className="small muted">{b.note}</p>}
                    {b && Object.entries(b.fields).map(([k, f]) => {
                      const key = `${id}.${k}`;
                      return <FieldEditor key={key} id={domId(key)} f={f} v={st.texts[key]} error={errors[key]} onChange={(v) => setText(key, v)} rich={!def.plain} maxItems={MAX_ITEMS} />;
                    })}
                    {b && id === "seo" && <Snippet title={String(st.texts["seo.title"] ?? "")} text={String(st.texts["seo.description"] ?? "")} path={def.path} />}
                    {own && (
                      <div id={domId(`custom.${id}`)} className="tx-body">
                        <TextInput id={`${id}-t`} name="Заголовок" value={own.title} onChange={(title) => setCustom(id, { title })} max={160} />
                        <TextInput id={`${id}-x`} name="Текст" value={own.text} onChange={(text) => setCustom(id, { text })} max={3000} multi rich />
                        <TextInput id={`${id}-l`} name="Подпись кнопки (можно без неё)" value={own.label} onChange={(label) => setCustom(id, { label })} max={60} />
                        <TextInput id={`${id}-h`} name="Куда ведёт кнопка" value={own.href} onChange={(href) => setCustom(id, { href })} max={400} hint="Страница сайта, например /dostavka/, или адрес с https://" />
                        {errors[`custom.${id}`] && <p className="tx-err" role="alert">{errors[`custom.${id}`]}</p>}
                        <button type="button" className="btn btn-quiet btn-sm" onClick={() => dropCustom(id)}>Удалить блок</button>
                      </div>
                    )}
                  </fieldset>
                )}
              </li>
            );
          })}
        </ol>
        {def.custom && st.custom.length < MAX_CUSTOM && <button type="button" className="btn btn-quiet btn-sm" style={{ marginTop: 12 }} disabled={pending} onClick={addCustom}>+ Добавить блок с текстом</button>}
        <Hints def={def} />
        <SaveBar dirty={dirty} pending={pending} onSave={() => run(() => saveTexts(def.id, st, rev))}>
          {dirty && <button type="button" className="btn btn-quiet btn-sm" disabled={pending} onClick={() => { if (confirm("Отменить несохранённые правки?")) { setSt(JSON.parse(saved) as State); setErrors({}); } }}>Отменить правки</button>}
        </SaveBar>

        <details className="panel adm-versions" data-history>
          <summary><b>История: было → стало</b> <span className="small muted">{history.length ? `${history.length}, последняя ${when(history[0].at)}` : "появится после первого сохранения"}</span></summary>
          {(history.length > 0 || Object.keys(edit.texts).length > 0) && <p style={{ marginTop: 12 }}><button type="button" className="btn btn-quiet btn-sm" disabled={pending} onClick={() => restore("start", "Вернуть исходные тексты всей страницы, как до первой правки?")}>Вернуть исходные тексты страницы</button></p>}
          <ol className="tx-history">
            {history.map((h, i) => (
              <li key={h.id}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <b>{when(h.at)}</b>
                  <button type="button" className="btn btn-quiet btn-sm" disabled={pending} onClick={() => restore(h.id, i ? `Вернуть страницу такой, какой она была до ${when(h.at)}? Правки после этого времени тоже отменятся.` : "Вернуть как было до последней правки?")}>Вернуть как было</button>
                </div>
                {h.changes.map((c, j) => (
                  <dl key={j} className="tx-diff">
                    <dt>{c.name}</dt>
                    <dd><span className="small muted">Было</span><p>{c.was || "пусто"}</p></dd>
                    <dd><span className="small muted">Стало</span><p>{c.now || "пусто"}</p></dd>
                  </dl>
                ))}
              </li>
            ))}
          </ol>
        </details>
      </div>
      {preview && <Preview id={def.id} state={now} shown={tab === "view"} />}
    </div>
  );
}

/** Примерный вид страницы в выдаче */
function Snippet({ title, text, path }: { title: string; text: string; path: string }) {
  return <div className="tx-snippet"><span className="small muted">Примерно так в поиске</span><b>{title}</b><span className="small">shinteka.ru{path}</span><p className="small">{text}</p></div>;
}

function Hints({ def }: { def: PageDef }) {
  if (def.plain) return null;
  const vars = Object.entries({ ...def.vars, ...GLOBAL_VARS });
  return (
    <details className="tx-hints small">
      <summary>Как сделать ссылку, жирный текст и что значат слова в фигурных скобках</summary>
      <p>Выделите слова и нажмите «Ж» или «Ссылка» над полем. Пустая строка начинает новый абзац. Пустое обязательное поле вернёт прежний текст.</p>
      <p>Слова в фигурных скобках сайт заменяет сам, их можно переставлять, но не переименовывать:</p>
      <ul>{vars.map(([k, v]) => <li key={k}><code>{`{${k}}`}</code> {v}</li>)}</ul>
    </details>
  );
}

function Preview({ id, state, shown }: { id: string; state: string; shown: boolean }) {
  const [wide, setWide] = useState(false);
  const [src, setSrc] = useState("");
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [w, setW] = useState(0);
  const token = useRef<string | undefined>(undefined);
  const seq = useRef(0);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!box) return;
    const o = new ResizeObserver(([e]) => setW(e.contentRect.width));
    o.observe(box);
    return () => o.disconnect();
  }, [box]);

  // правка → черновик на сервере → та же страница сайта в рамке; обновляем, когда перестали печатать
  useEffect(() => {
    const n = ++seq.current;
    const h = setTimeout(async () => {
      const t = await draftTexts(id, JSON.parse(state), token.current).catch(() => null);
      if (!t || n !== seq.current) return;
      if (t === token.current && frame.current?.contentWindow) frame.current.contentWindow.location.reload(); // место прокрутки сохраняется
      else { token.current = t; setSrc(`/prosmotr/${id}/?d=${t}`); }
    }, token.current ? 700 : 0);
    return () => clearTimeout(h);
  }, [id, state]);

  const width = wide ? 1280 : 375;
  const scale = w ? Math.min(1, w / width) : 1;
  return (
    <aside className="tx-view" aria-label="Как будет на сайте">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
        <b>Как будет на сайте</b>
        <span className="row" role="group" aria-label="Ширина экрана" style={{ gap: 6 }}>
          <button type="button" className={`chip${wide ? "" : " on"}`} aria-pressed={!wide} onClick={() => setWide(false)}>Телефон</button>
          <button type="button" className={`chip${wide ? " on" : ""}`} aria-pressed={wide} onClick={() => setWide(true)}>Компьютер</button>
        </span>
      </div>
      <div className="tx-frame" ref={setBox} data-shown={shown}>
        {src && w > 0 && <iframe ref={frame} src={src} title="Предпросмотр страницы" style={{ width, height: `${100 / scale}%`, transform: `scale(${scale})`, marginLeft: Math.max(0, (w - width * scale) / 2) }} />}
      </div>
      <p className="small muted">Пока не нажали «Сохранить», это видите только вы. Кнопки и ссылки здесь не нажимаются.</p>
    </aside>
  );
}
