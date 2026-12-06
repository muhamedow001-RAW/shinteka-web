// Мок API Tires Sync v1 для разработки сайта (контракт: app/lib/tires-sync/contract.ts).
// Только встроенные модули node. Данные в памяти, фиктивные. Запуск: node tools/mock-ts/server.mjs
import http from "node:http";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";

const PORT = Number(process.env.PORT ?? process.env.MOCK_PORT ?? 4010);
const HOST = process.env.MOCK_HOST ?? "127.0.0.1";
const API_KEY = process.env.MOCK_TS_API_KEY ?? process.env.TS_API_KEY ?? "dev-ts-key";
const WEBHOOK_URL = process.env.SITE_WEBHOOK_URL ?? "http://localhost:3000/api/ts/webhook/";
const WEBHOOK_SECRET = process.env.TS_WEBHOOK_SECRET ?? "dev-webhook-secret";
const SITE_SECRET = process.env.TS_SITE_WEBHOOK_SECRET ?? "dev-site-secret";
const STAGE_MS = Number(process.env.MOCK_STAGE_MS ?? 20000); // 0 — не двигать этапы сами
const PREFIX = "/api/site/v1";
const MAX_BODY = 1024 * 1024;

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const nowIso = () => {
  const d = new Date(Date.now() + 3 * 3600e3);
  return d.toISOString().slice(0, 19) + "+03:00";
};
const day = (n) => new Date(Date.now() + 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10);

// ---------- Данные (та же логика, что демо-каталог app/lib/catalog.ts; id совпадают: D1001…) ----------

const MODELS = [
  ["Ikon", "Character Ice 7", "winter", true, "Россия", 5200],
  ["Ikon", "Autograph Snow 3", "winter", false, "Россия", 5600],
  ["Cordiant", "Snow Cross 2", "winter", true, "Россия", 4100],
  ["Viatti", "Brina Nordico", "winter", true, "Россия", 3900],
  ["Kumho", "WinterCraft Ice WI32", "winter", true, "Корея", 5400],
  ["Yokohama", "iceGuard IG65", "winter", true, "Россия", 6900],
  ["Hankook", "Winter i*cept IZ3", "winter", false, "Корея", 6200],
  ["Cordiant", "Comfort 2", "summer", false, "Россия", 3600],
  ["Ikon", "Nordman SX3", "summer", false, "Россия", 3900],
  ["Kumho", "Ecsta HS52", "summer", false, "Корея", 5100],
  ["Yokohama", "BluEarth-Es ES32", "summer", false, "Россия", 5300],
  ["Hankook", "Kinergy 4S2", "all", false, "Корея", 5800],
];
const SIZES = [
  [175, 65, 14, "82", "T"], [185, 65, 15, "92", "T"], [195, 65, 15, "95", "T"], [205, 55, 16, "94", "T"], [205, 60, 16, "96", "T"],
  [215, 60, 16, "99", "H"], [215, 65, 16, "102", "T"], [225, 45, 17, "94", "V"], [225, 55, 17, "101", "V"], [235, 55, 18, "104", "V"],
];
const rnd = (seed) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

const points = [
  ["yunona", "Юнона", "на Юноне", 2],
  ["rustaveli", "Руставели", "на Руставели", 2],
  ["yanino", "Янино", "в Янино", 1],
].map(([slug, name, where, posts], i) => ({
  id: i + 1,
  name,
  address: `Санкт-Петербург, точка «${name}» (мок)`,
  hours: "Ежедневно 9:00–21:00",
  mapUrl: "",
  managerName: `Менеджер ${name}`,
  managerPhone: `+7812000000${i + 1}`,
  pickup: true,
  whereText: where,
  site: { slug, visible: true, lat: null, lng: null, phone: `+7812000000${i + 1}`, posts, slotMinutes: 60, services: [], note: "мок" },
  updatedAt: nowIso(),
}));

let rev = 1;
const items = new Map(); // id → TsTire
const callbacks = new Map(); // id → заявка на звонок
const leads = new Map(); // id → заявка партнёра (B2B-лид)
const removedLog = []; // {id, rev}
{
  let n = 0;
  for (const [brand, model, season, studded, country, base] of MODELS) {
    for (const [width, profile, diameter, li, si] of SIZES) {
      n++;
      if (rnd(n) < 0.42) continue;
      const price = Math.round((base + (diameter - 14) * 900 + (width - 175) * 12 + rnd(n + 7) * 600) / 10) * 10;
      const stock = points
        .map((p, pi) => ({ kind: "point", pointId: p.id, qty: rnd(n * 3 + pi) < 0.45 ? 0 : Math.floor(rnd(n * 5 + pi) * 12), readyDate: day(0) }))
        .filter((x) => x.qty > 0);
      stock.push({ kind: "supplier", warehouse: "СПб", qty: Math.floor(rnd(n + 11) * 40) + 4, readyDate: day(2 + Math.floor(rnd(n + 3) * 3)) });
      const id = `D${1000 + n}`;
      items.set(id, {
        id,
        article: `ART-${1000 + n}`,
        brand,
        model,
        supplierName: `${brand.toUpperCase()} ${model} ${width}/${profile}R${diameter} ${li}${si}`,
        title: `${brand} ${model} ${width}/${profile} R${diameter} ${li}${si}`,
        width, profile, diameter, loadIndex: li, speedIndex: si,
        season, studded, runflat: false, xl: false, carType: "", homologation: "", country,
        dotYear: rnd(n + 1) < 0.8 ? 2026 : 2025,
        images: [],
        offer: offerOf(id, price, stock),
        rev,
        updatedAt: nowIso(),
      });
    }
  }
}
function offerOf(id, price, stock, available = true) {
  const totalQty = stock.reduce((a, s) => a + s.qty, 0);
  return { id, price, price4: price * 4, totalQty, stock, available: available && totalQty > 0, ...(available && totalQty > 0 ? {} : { reason: "absent_from_supplier" }) };
}
function bumpItem(t) {
  rev++;
  t.rev = rev;
  t.updatedAt = nowIso();
}

// ---------- Заказы, записи, идемпотентность ----------

const STAGE_NAMES = { from_point: "Передано с точки", placed: "Заказ оформлен", moving: "Едет на точку", at_point: "На точке", done: "Выполнено", cancel: "Отмена" };
const STATUS = { from_point: "accepted", new: "accepted", talk: "accepted", wait: "accepted", placed: "placed", moving: "in_transit", at_point: "ready", shipped: "shipped", done: "done", cancel: "cancelled" };
const NEXT = { from_point: "placed", placed: "moving", moving: "at_point", at_point: "done" };
let orderSeq = 5000;
let orderRev = 0;
const orders = new Map(); // id → TsOrder (+ _rev)
const bookings = new Map(); // site id → TsBooking
const idem = new Map(); // key → {hash, status, body}
const clients = new Map(); // phone → client
let failNext = { status: 0, count: 0 };

function touchOrder(o, patch = {}) {
  Object.assign(o, patch);
  o.version++;
  o.updatedAt = nowIso();
  o.status = STATUS[o.stage.code] ?? "in_work";
  o.supplierPlaced = ["placed", "moving", "at_point", "shipped", "done"].includes(o.stage.code);
  o.cancellable = ["from_point", "new", "talk", "wait"].includes(o.stage.code);
  o._rev = ++orderRev;
}
const pub = (o) => {
  const { _rev, ...rest } = o;
  void _rev;
  return rest;
};
function setStage(o, code, extra = {}) {
  o.stage = { code, name: STAGE_NAMES[code] ?? code };
  if (code === "at_point") o.reserveUntil = day(3);
  touchOrder(o, extra);
}

// ---------- Вебхуки мок → сайт (подпись как в контракте, повторы коротко: 2, 5, 15, 60 с) ----------

const sentEvents = [];
const RETRY = [2000, 5000, 15000, 60000];
function emit(type, data) {
  const ev = { id: randomUUID(), type, occurredAt: nowIso(), data };
  sentEvents.push(ev);
  if (sentEvents.length > 200) sentEvents.shift();
  deliver(ev, 0);
  return ev;
}
async function deliver(ev, attempt, sigOverride) {
  const body = JSON.stringify(ev);
  const t = Math.floor(Date.now() / 1000);
  const sig = sigOverride ?? `t=${t},v1=${createHmac("sha256", WEBHOOK_SECRET).update(`${t}.${body}`).digest("hex")}`;
  try {
    const res = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-TS-Signature": sig, "X-TS-Event-Id": ev.id },
      body,
      signal: AbortSignal.timeout(5000),
    });
    const text = await res.text();
    log(`→ webhook ${ev.type} ${ev.id.slice(0, 8)} → ${res.status} ${text.slice(0, 120)}`);
    if (res.status >= 500 || res.status === 429) throw new Error(`HTTP ${res.status}`);
    return { status: res.status, body: text };
  } catch (e) {
    if (sigOverride) return { status: 0, body: String(e) };
    if (attempt < RETRY.length) setTimeout(() => deliver(ev, attempt + 1), RETRY[attempt]).unref();
    else log(`× webhook ${ev.type} ${ev.id.slice(0, 8)} не доставлен: ${e.message}`);
    return { status: 0, body: String(e) };
  }
}

// ---------- HTTP ----------

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...headers });
  res.end(body === undefined ? "" : JSON.stringify(body));
};
const err = (res, status, error, message, extra = {}) => send(res, status, { error, message, ...extra });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error("too_large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function authOk(req) {
  const h = req.headers.authorization ?? "";
  const got = createHash("sha256").update(h.startsWith("Bearer ") ? h.slice(7) : "").digest();
  const want = createHash("sha256").update(API_KEY).digest();
  return timingSafeEqual(got, want);
}

function page(list, q) {
  const limit = Math.min(Math.max(Number(q.get("limit") ?? 500) || 500, 1), 500);
  const start = Number(q.get("cursor") ?? 0) || 0;
  const slice = list.slice(start, start + limit);
  return { slice, nextCursor: start + limit < list.length ? String(start + limit) : null };
}
const sortedItems = () => [...items.values()].sort((a, b) => (a.id < b.id ? -1 : 1));

function quoteLines(lines) {
  return lines.map((l) => {
    const t = items.get(l.goodsId);
    const ok = t && t.offer.available;
    return { goodsId: l.goodsId, qty: l.qty, price: t ? t.offer.price : 0, available: !!ok && l.qty <= t.offer.totalQty, maxQty: ok ? t.offer.totalQty : 0 };
  });
}

async function api(req, res, path, q) {
  const m = req.method;
  let raw = "";
  if (m === "POST" || m === "PATCH" || m === "PUT" || m === "DELETE") {
    try {
      raw = await readBody(req);
    } catch {
      return err(res, 413, "invalid", "тело больше 1 МБ");
    }
  }
  let body = {};
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      return err(res, 400, "invalid", "не JSON");
    }
  }

  // вебхук сайт → TS (своя подпись)
  if (m === "POST" && path === "/webhook") {
    const sig = String(req.headers["x-ts-signature"] ?? "");
    const t = Number(/t=(\d+)/.exec(sig)?.[1]);
    const v1 = /v1=([0-9a-f]{64})/.exec(sig)?.[1] ?? "";
    const want = createHmac("sha256", SITE_SECRET).update(`${t}.${raw}`).digest("hex");
    if (!t || Math.abs(Date.now() / 1000 - t) > 300 || v1.length !== 64 || !timingSafeEqual(Buffer.from(v1), Buffer.from(want))) return err(res, 401, "unauthorized", "подпись");
    log("← site event", body.type);
    return send(res, 200, { ok: true, receivedAt: nowIso() });
  }

  if (!authOk(req)) return err(res, 401, "unauthorized", "нужен Bearer-ключ");
  if (failNext.count > 0) {
    failNext.count--;
    const s = failNext.status;
    return s === 429 ? err(res, 429, "rate_limited", "мок: лимит", {}) : err(res, s, "busy", `мок: ${s}`);
  }

  // идемпотентность POST/PATCH по ключу и телу
  const key = req.headers["idempotency-key"];
  const hash = createHash("sha256").update(`${m} ${path} ${raw}`).digest("hex");
  if ((m === "POST" || m === "PATCH") && key && idem.has(key)) {
    const prev = idem.get(key);
    if (prev.hash !== hash) return err(res, 422, "idempotency_mismatch", "тот же ключ, другое тело");
    const b = prev.body && typeof prev.body === "object" && "order" in prev.body ? { ...prev.body, replayed: true } : prev.body;
    return send(res, prev.status, b);
  }
  const remember = (status, b) => {
    if (key && (m === "POST" || m === "PATCH")) idem.set(key, { hash, status, body: b });
    return send(res, status, b);
  };

  let mm;
  // ----- чтение -----
  if (m === "GET" && path === "/health") return send(res, 200, { ok: true, rev, cycleAt: nowIso(), stockAt: nowIso(), outboxPending: 0 });
  if (m === "GET" && path === "/catalog") {
    const { slice, nextCursor } = page(sortedItems(), q);
    return send(res, 200, { items: slice, nextCursor, rev });
  }
  if (m === "GET" && path === "/catalog/changes") {
    const since = Number(q.get("since_rev"));
    const upd = q.get("updated_since");
    if (!Number.isFinite(since) && !upd) return err(res, 400, "invalid", "нужен since_rev или updated_since");
    const changed = sortedItems().filter((t) => (Number.isFinite(since) ? t.rev > since : t.updatedAt > upd));
    const { slice, nextCursor } = page(changed, q);
    const removed = nextCursor ? [] : removedLog.filter((r) => (Number.isFinite(since) ? r.rev > since : true)).map((r) => r.id);
    return send(res, 200, { items: slice, removed, nextCursor, rev });
  }
  if (m === "GET" && (mm = /^\/catalog\/([^/]+)$/.exec(path))) {
    const t = items.get(decodeURIComponent(mm[1]));
    return t ? send(res, 200, t) : err(res, 404, "not_found", "нет позиции");
  }
  if (m === "GET" && path === "/offers") {
    const ids = (q.get("ids") ?? "").split(",").filter(Boolean);
    if (ids.length > 200) return err(res, 400, "invalid", "ids ≤ 200");
    return send(res, 200, ids.map((id) => items.get(id)?.offer).filter(Boolean));
  }
  if (m === "GET" && path === "/points") return send(res, 200, points);
  if (m === "GET" && path === "/orders/changes") {
    const since = Number(q.get("since_rev") ?? 0) || 0;
    const list = [...orders.values()].filter((o) => o._rev > since).sort((a, b) => a._rev - b._rev).slice(0, 500);
    return send(res, 200, { orders: list.map(pub), rev: list.length ? list[list.length - 1]._rev : Math.max(since, orderRev) });
  }
  if (m === "GET" && (mm = /^\/orders\/(\d+)$/.exec(path))) {
    const o = orders.get(Number(mm[1]));
    return o ? send(res, 200, pub(o)) : err(res, 404, "not_found", "нет заказа");
  }

  // ----- запись: заказы -----
  if (m === "POST" && path === "/orders/quote") {
    if (!Array.isArray(body.lines)) return err(res, 400, "invalid", "lines");
    const lines = quoteLines(body.lines);
    return send(res, 200, { lines, total: lines.reduce((a, l) => a + l.price * l.qty, 0), readyDate: day(2) });
  }
  if (m === "POST" && path === "/orders") {
    if (!body.siteOrderId || !Array.isArray(body.lines) || !body.lines.length || body.lines.length > 50 || !body.client?.phone) return err(res, 400, "invalid", "проверьте поля");
    const lines = quoteLines(body.lines);
    const bad = lines.find((l) => !l.available);
    if (bad) return remember(409, { error: "out_of_stock", message: `нет в наличии: ${bad.goodsId}`, offers: lines.map((l) => items.get(l.goodsId)?.offer).filter(Boolean) });
    const total = lines.reduce((a, l) => a + l.price * l.qty, 0);
    if (total !== body.expectedTotal) return remember(409, { error: "price_changed", message: `сумма сейчас ${total}`, offers: lines.map((l) => items.get(l.goodsId).offer) });
    const existing = [...orders.values()].find((o) => o.siteOrderId === body.siteOrderId);
    if (existing) return remember(200, { order: pub(existing), replayed: true });
    const o = {
      id: ++orderSeq,
      siteOrderId: String(body.siteOrderId),
      version: 0,
      stage: { code: "from_point", name: STAGE_NAMES.from_point },
      status: "accepted",
      lines: lines.map((l) => {
        const t = items.get(l.goodsId);
        return { lineId: orderSeq * 100 + Math.floor(Math.random() * 99), goodsId: l.goodsId, article: t.article, name: t.title, qty: l.qty, price: l.price, from: "supplier" };
      }),
      total,
      client: { id: 1, ...body.client },
      way: body.way ?? "point",
      pointId: body.pointId ?? null,
      deliveryDate: body.wishDate ?? "",
      deliveryTime: body.wishTime ?? "",
      reserveUntil: "",
      comment: String(body.comment ?? "") + (body.test ? " [test]" : ""),
      withMounting: !!body.withMounting,
      ...(body.bookingId ? { bookingId: body.bookingId } : {}),
      supplierPlaced: false,
      cancellable: true,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    touchOrder(o);
    orders.set(o.id, o);
    log(`+ заказ ${o.id} (${o.siteOrderId}) ${total} ₽${body.test ? " test" : ""}`);
    return remember(201, { order: pub(o), replayed: false });
  }
  if (m === "PATCH" && (mm = /^\/orders\/(\d+)$/.exec(path))) {
    const o = orders.get(Number(mm[1]));
    if (!o) return err(res, 404, "not_found", "нет заказа");
    if (Number(req.headers["if-match"]) !== o.version) return err(res, 409, "version_conflict", "заказ изменён", { current: pub(o) });
    if (o.supplierPlaced && body.pointId !== undefined && body.pointId !== o.pointId) return remember(202, { order: pub(o), pendingManager: true });
    const patch = {};
    if (body.pointId !== undefined) patch.pointId = body.pointId;
    if (body.wishDate !== undefined) patch.deliveryDate = body.wishDate;
    if (body.wishTime !== undefined) patch.deliveryTime = body.wishTime;
    if (body.comment !== undefined) patch.comment = body.comment;
    if (body.client) patch.client = { ...o.client, ...body.client };
    touchOrder(o, patch);
    return remember(200, { order: pub(o), pendingManager: false });
  }
  if (m === "POST" && (mm = /^\/orders\/(\d+)\/cancel$/.exec(path))) {
    const o = orders.get(Number(mm[1]));
    if (!o) return err(res, 404, "not_found", "нет заказа");
    if (o.stage.code === "cancel") return remember(200, { order: pub(o) });
    if (!o.cancellable) return remember(409, { error: "in_work", message: "заказ уже оформлен у поставщика" });
    setStage(o, "cancel", { cancelReason: String(body.reason ?? "отменил клиент") });
    return remember(200, { order: pub(o) });
  }
  if (m === "POST" && path === "/leads") {
    // заявка «Стать партнёром» → лид в «B2B-клиенты»; повтор по siteId — тот же лид
    if (!body.siteId || !body.phone || !Array.isArray(body.formats)) return err(res, 400, "invalid", "нужны siteId, phone, formats");
    let l = [...leads.values()].find((x) => x.siteId === body.siteId);
    if (!l) { l = { id: leads.size + 1, ...body, status: "lead", receivedAt: nowIso() }; leads.set(l.id, l); log("B2B-лид", l.id, body.formats.join("+")); }
    return remember(200, { ok: true, id: l.id });
  }
  if (m === "POST" && path === "/callbacks") {
    // заявка «Перезвоните мне» → задача менеджеру (в панели TS — с уведомлением); повтор по siteId — та же задача
    if (!body.siteId || !body.phone) return err(res, 400, "invalid", "нужны siteId и phone");
    let t = [...callbacks.values()].find((x) => x.siteId === body.siteId);
    if (!t) { t = { id: callbacks.size + 1, ...body, status: "new", receivedAt: nowIso() }; callbacks.set(t.id, t); log("задача: перезвонить", t.id, body.when, body.night ? "(ночью)" : ""); }
    return remember(200, { ok: true, id: t.id });
  }
  if (m === "POST" && (mm = /^\/orders\/(\d+)\/notices$/.exec(path))) {
    // журнал уведомлений покупателю: показывается в карточке заказа панели TS
    const o = orders.get(Number(mm[1]));
    if (!o) return err(res, 404, "not_found", "нет заказа");
    if (!Array.isArray(body.notices)) return err(res, 400, "invalid", "notices — массив");
    o.notices = o.notices ?? [];
    for (const n of body.notices) if (!o.notices.some((x) => x.at === n.at && x.channel === n.channel)) o.notices.push(n);
    return remember(200, { ok: true, count: o.notices.length });
  }
  if (m === "POST" && (mm = /^\/orders\/(\d+)\/confirm-change$/.exec(path))) {
    const o = orders.get(Number(mm[1]));
    if (!o) return err(res, 404, "not_found", "нет заказа");
    if (body.version !== o.version) return err(res, 409, "version_conflict", "заказ изменён", { current: pub(o) });
    if (!o.needsConfirm) return err(res, 400, "invalid", "нечего подтверждать");
    if (body.accept) touchOrder(o, { needsConfirm: undefined, total: o.needsConfirm.newTotal });
    else setStage(o, "cancel", { needsConfirm: undefined, cancelReason: "клиент не согласен с изменением" });
    return remember(200, { order: pub(o) });
  }

  // ----- записи на монтаж -----
  if (m === "POST" && path === "/bookings") {
    if (!body.id || !body.pointId || !body.date || !body.time) return err(res, 400, "invalid", "проверьте поля");
    const b = { ...body, tsId: bookings.size + 1, version: 1, status: "new", createdAt: nowIso(), updatedAt: nowIso() };
    bookings.set(b.id, b);
    return remember(201, { booking: b, replayed: false });
  }
  if ((m === "PATCH" || m === "DELETE") && (mm = /^\/bookings\/([^/]+)$/.exec(path))) {
    const b = bookings.get(decodeURIComponent(mm[1]));
    if (!b) return err(res, 404, "not_found", "нет записи");
    if (Number(req.headers["if-match"]) !== b.version) return err(res, 409, "version_conflict", "запись изменена", { current: b });
    Object.assign(b, m === "DELETE" ? { status: "cancelled" } : body, { version: b.version + 1, updatedAt: nowIso() });
    return m === "DELETE" ? send(res, 204) : remember(200, { booking: b });
  }

  // ----- точки и клиенты -----
  if (m === "PUT" && (mm = /^\/points\/(\d+)\/site$/.exec(path))) {
    const p = points.find((x) => x.id === Number(mm[1]));
    if (!p) return err(res, 404, "not_found", "нет точки");
    p.site = { ...p.site, ...body };
    p.updatedAt = nowIso();
    return send(res, 200, { point: p });
  }
  if (m === "POST" && path === "/points") {
    if (!body.name || !body.site?.slug) return err(res, 400, "invalid", "name, site.slug");
    const p = { id: points.length + 1, name: body.name, address: body.address ?? "", hours: body.hours ?? "", mapUrl: body.mapUrl ?? "", managerName: body.managerName ?? "", managerPhone: body.managerPhone ?? "", pickup: false, whereText: "", site: body.site, updatedAt: nowIso() };
    points.push(p);
    return remember(201, { point: p });
  }
  if (m === "POST" && path === "/clients") {
    if (!body.phone) return err(res, 400, "invalid", "phone");
    const prev = clients.get(body.phone);
    const c = { ...(prev ?? { id: clients.size + 1 }), ...body, id: prev?.id ?? clients.size + 1 };
    clients.set(body.phone, c);
    return remember(200, { client: c, created: !prev });
  }
  return err(res, 404, "not_found", `нет ручки ${m} ${path}`);
}

// ---------- Управление моком: /__mock/* (только локально) ----------

async function control(req, res, path) {
  const raw = req.method === "POST" ? await readBody(req).catch(() => "") : "";
  let b = {};
  try {
    b = raw ? JSON.parse(raw) : {};
  } catch {
    return err(res, 400, "invalid", "не JSON");
  }
  const anyItem = () => items.get(b.id) ?? sortedItems()[0];
  switch (path) {
    case "/__mock/state":
      return send(res, 200, { rev, orderRev, items: items.size, orders: [...orders.values()].map(pub), bookings: [...bookings.values()], failNext, events: sentEvents.slice(-20).map((e) => ({ id: e.id, type: e.type })) });
    case "/__mock/price": {
      const t = anyItem();
      const price = Number(b.price) || Math.round(t.offer.price * 1.1);
      t.offer = offerOf(t.id, price, t.offer.stock, t.offer.available);
      bumpItem(t);
      const ev = emit("catalog.changed", { rev, changed: 1, removed: 0 });
      return send(res, 200, { id: t.id, price, rev, event: ev.id });
    }
    case "/__mock/out-of-stock": {
      const t = anyItem();
      t.offer = offerOf(t.id, t.offer.price, t.offer.stock.map((s) => ({ ...s, qty: 0 })), false);
      bumpItem(t);
      const ev = emit("catalog.changed", { rev, changed: 1, removed: 0 });
      const open = [...orders.values()].filter((o) => o.cancellable && o.lines.some((l) => l.goodsId === t.id));
      if (open.length) emit("offer.unavailable", { ids: [t.id], orderIds: open.map((o) => o.id) });
      return send(res, 200, { id: t.id, rev, event: ev.id, orders: open.map((o) => o.id) });
    }
    case "/__mock/remove": {
      const t = anyItem();
      items.delete(t.id);
      rev++;
      removedLog.push({ id: t.id, rev });
      emit("catalog.changed", { rev, changed: 0, removed: 1 });
      return send(res, 200, { id: t.id, rev });
    }
    case "/__mock/supplier-refuse": {
      const o = orders.get(Number(b.orderId)) ?? [...orders.values()].reverse().find((x) => x.stage.code !== "cancel" && x.stage.code !== "done");
      if (!o) return err(res, 404, "not_found", "нет заказа");
      setStage(o, "cancel", { cancelReason: b.reason ?? "отказ поставщика" });
      emit("order.cancelled", pub(o));
      return send(res, 200, { order: pub(o) });
    }
    case "/__mock/manager-change": {
      const o = orders.get(Number(b.orderId)) ?? [...orders.values()].pop();
      if (!o) return err(res, 404, "not_found", "нет заказа");
      const newTotal = Number(b.newTotal) || Math.round(o.total * 1.05);
      touchOrder(o, { needsConfirm: { reason: b.reason ?? "поставщик поднял цену", oldTotal: o.total, newTotal } });
      emit("order.updated", pub(o));
      return send(res, 200, { order: pub(o) });
    }
    case "/__mock/advance": {
      const o = orders.get(Number(b.orderId)) ?? [...orders.values()].find((x) => NEXT[x.stage.code]);
      if (!o || !NEXT[o.stage.code]) return err(res, 404, "not_found", "нечего двигать");
      setStage(o, NEXT[o.stage.code]);
      emit("order.updated", pub(o));
      return send(res, 200, { order: pub(o) });
    }
    case "/__mock/fail":
      failNext = { status: [429, 500, 502, 503].includes(Number(b.status)) ? Number(b.status) : 500, count: Math.min(Math.max(Number(b.count ?? 1) || 0, 0), 100) };
      return send(res, 200, failNext);
    case "/__mock/resend-last": {
      const ev = sentEvents[sentEvents.length - 1];
      if (!ev) return err(res, 404, "not_found", "событий ещё не было");
      return send(res, 200, { id: ev.id, result: await deliver(ev, RETRY.length) });
    }
    case "/__mock/send-bad-signature": {
      const ev = { id: randomUUID(), type: "catalog.changed", occurredAt: nowIso(), data: { rev: rev + 1, changed: 0, removed: 0 } };
      return send(res, 200, { id: ev.id, result: await deliver(ev, RETRY.length, `t=${Math.floor(Date.now() / 1000)},v1=${"0".repeat(64)}`) });
    }
    case "/__mock/emit": {
      if (!b.type || b.data === undefined) return err(res, 400, "invalid", "type, data");
      const ev = emit(String(b.type), b.data);
      return send(res, 200, { id: ev.id });
    }
    default:
      return err(res, 404, "not_found", "нет команды");
  }
}

// ---------- Таймер этапов: заказы двигаются from_point → placed → moving → at_point → done ----------

if (STAGE_MS > 0) {
  setInterval(() => {
    for (const o of orders.values()) {
      const next = NEXT[o.stage.code];
      if (!next || o.needsConfirm) continue;
      setStage(o, next);
      emit("order.updated", pub(o));
    }
    for (const b of bookings.values()) {
      if (b.status !== "new") continue;
      Object.assign(b, { status: "confirmed", version: b.version + 1, updatedAt: nowIso() });
      emit("booking.updated", b);
    }
  }, STAGE_MS).unref();
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname.startsWith("/__mock/")) return await control(req, res, url.pathname);
    if (!url.pathname.startsWith(PREFIX + "/")) return err(res, 404, "not_found", `API под ${PREFIX}`);
    const path = url.pathname.slice(PREFIX.length);
    log(`${req.method} ${path}${url.search}`);
    return await api(req, res, path, url.searchParams);
  } catch (e) {
    log("! ошибка", e);
    if (!res.headersSent) err(res, 500, "busy", "ошибка мока");
  }
});
server.listen(PORT, HOST, () => {
  log(`mock-ts: http://${HOST}:${PORT}${PREFIX}  позиций ${items.size}, точек ${points.length}, rev ${rev}`);
  log(`вебхуки → ${WEBHOOK_URL}; этапы каждые ${STAGE_MS || "∞"} мс`);
});
const stop = () => server.close(() => process.exit(0));
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
