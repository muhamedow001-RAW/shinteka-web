import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { catalog, totalQty } from "@/lib/catalog";
import { SEED_PRICES, mountForWheel, tireKind } from "@/lib/prices";

const full = (t: ReturnType<typeof catalog>[number]) => mountForWheel(SEED_PRICES, "replace", tireKind(t), t.diameter);
import { form, freshStore } from "./helpers";

const hdrs = vi.hoisted(() => ({ ip: "1.1.1.1" }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-real-ip": hdrs.ip }),
}));

// 2026-12-01 09:30 UTC = 12:30 по Москве → сегодня слоты до 12:00 включительно прошли
const NOW = new Date("2026-12-01T09:30:00Z");
const TODAY = "2026-12-01";
const TOMORROW = "2026-12-02";

let ctx: Awaited<ReturnType<typeof freshStore>>;
let actions: typeof import("@/app/actions");
let ipN = 0;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  hdrs.ip = `10.0.0.${++ipN}`; // свой IP на тест — лимит не мешает другим тестам
  process.env.BOOKING_ONLINE = "1"; // форма записи выключена на сайте, но код держим рабочим
  ctx = await freshStore();
  actions = await import("@/app/actions");
});
afterEach(() => {
  vi.useRealTimers();
  ctx.cleanup();
});

const okBooking = (over: Record<string, string | undefined> = {}) =>
  form({ pointId: "yunona", date: TOMORROW, time: "10:00", name: "Иван", phone: "+7 921 123-45-67", consent: "on", website: "", car: "", diameter: "", ...over });

const empty = { ok: false, message: "" };

describe("createBooking", () => {
  it("пока онлайн-запись выключена — отказ без записи в файл", async () => {
    delete process.env.BOOKING_ONLINE;
    const r = await actions.createBooking(empty, okBooking());
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/Онлайн-записи пока нет/);
  });

  it("валидная запись сохраняется с нормализованным телефоном", async () => {
    const r = await actions.createBooking(empty, okBooking({ car: " Kia\u0000Rio ", diameter: "16" }));
    expect(r.ok).toBe(true);
    expect(r.id).toMatch(/^Z/);
    const list = await ctx.store.getBookings();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: r.id, pointId: "yunona", date: TOMORROW, time: "10:00", phone: "+79211234567", car: "Kia Rio", diameter: 16, status: "new" });
  });

  it("пустые поля → ошибки по полям, ничего не сохраняется", async () => {
    const r = await actions.createBooking(empty, form({}));
    expect(r.ok).toBe(false);
    expect(Object.keys(r.errors ?? {})).toEqual(expect.arrayContaining(["pointId", "date", "time", "name", "phone", "consent"]));
    expect(await ctx.store.getBookings()).toEqual([]);
  });

  it("короткое имя и нет согласия", async () => {
    const r = await actions.createBooking(empty, okBooking({ name: "И", consent: undefined }));
    expect(r.errors?.name).toBe("Укажите имя");
    expect(r.errors?.consent).toBe("Нужно согласие на обработку данных");
  });

  it.each(["123", "+1 202 555 0100", "abc"])("неверный телефон %j", async (phone) => {
    const r = await actions.createBooking(empty, okBooking({ phone }));
    expect(r.ok).toBe(false);
    expect(r.errors?.phone).toMatch(/российский телефон/);
  });

  it("honeypot website заполнен → отказ", async () => {
    const r = await actions.createBooking(empty, okBooking({ website: "http://spam.example" }));
    expect(r.ok).toBe(false);
    expect(r.errors?.website).toBeDefined();
    expect(await ctx.store.getBookings()).toEqual([]);
  });

  it("время не из сетки слотов", async () => {
    const r = await actions.createBooking(empty, okBooking({ time: "10:30" }));
    expect(r.errors?.time).toBe("Выберите время");
  });

  it("прошедшее время сегодня → отказ, будущее сегодня → ок", async () => {
    const past = await actions.createBooking(empty, okBooking({ date: TODAY, time: "12:00" }));
    expect(past).toMatchObject({ ok: false, errors: { time: "Прошло" } });
    const later = await actions.createBooking(empty, okBooking({ date: TODAY, time: "13:00" }));
    expect(later.ok).toBe(true);
  });

  it("дата в прошлом или дальше 30 дней", async () => {
    expect((await actions.createBooking(empty, okBooking({ date: "2026-11-30" }))).errors?.date).toBeDefined();
    expect((await actions.createBooking(empty, okBooking({ date: "2027-01-01" }))).errors?.date).toBeDefined();
    expect((await actions.createBooking(empty, okBooking({ date: "2026-12-31" }))).ok).toBe(true);
  });

  it("занятый слот: на точке с 1 постом вторая запись в то же время отклоняется", async () => {
    expect((await actions.createBooking(empty, okBooking({ pointId: "yanino" }))).ok).toBe(true);
    const r = await actions.createBooking(empty, okBooking({ pointId: "yanino" }));
    expect(r).toMatchObject({ ok: false, errors: { time: "Занято" } });
  });

  it("на точке с 2 постами занято с третьей записи", async () => {
    expect((await actions.createBooking(empty, okBooking())).ok).toBe(true);
    expect((await actions.createBooking(empty, okBooking())).ok).toBe(true);
    expect((await actions.createBooking(empty, okBooking())).errors?.time).toBe("Занято");
  });

  it("неактивная или несуществующая точка", async () => {
    const pts = await ctx.store.getPoints();
    await ctx.store.savePoints(pts.map((p) => (p.id === "rustaveli" ? { ...p, active: false } : p)));
    expect((await actions.createBooking(empty, okBooking({ pointId: "rustaveli" }))).errors?.pointId).toBe("Выберите точку");
    expect((await actions.createBooking(empty, okBooking({ pointId: "nope" }))).errors?.pointId).toBe("Выберите точку");
  });

  it("rate limit: 5 попыток за 10 минут с одного IP", async () => {
    for (let i = 0; i < 5; i++) await actions.createBooking(empty, form({}));
    const r = await actions.createBooking(empty, okBooking());
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/Слишком много попыток/);
    hdrs.ip = "192.168.1.1";
    expect((await actions.createBooking(empty, okBooking())).ok).toBe(true);
  });

  // БАГ: app/app/actions.ts:40-44 — проверка слота и read→push→save не атомарны.
  // Параллельные запросы читают один и тот же список и затирают друг друга. Когда починят — убрать .fails.
  it("параллельные записи не теряются", async () => {
    const times = ["10:00", "11:00", "13:00", "14:00", "15:00"];
    const res = await Promise.all(times.map((time) => actions.createBooking(empty, okBooking({ time }))));
    expect(res.every((r) => r.ok)).toBe(true);
    expect(await ctx.store.getBookings()).toHaveLength(times.length);
  });
});

// товар с известным остатком < 20 (чтобы проверить «больше остатка», не упираясь в zod max 20)
const small = catalog().find((t) => totalQty(t) < 20) ?? catalog()[0];
const tire = catalog().find((t) => totalQty(t) >= 4)!;

const okOrder = (over: Record<string, unknown> = {}) => ({
  lines: [{ tireId: tire.id, qty: 4 }],
  pointId: "yunona",
  withMounting: true,
  name: "Иван",
  phone: "89211234567",
  consent: true,
  ...over,
});

describe("createOrder", () => {
  it("цена и сумма берутся с сервера, подмена price игнорируется", async () => {
    const r = await actions.createOrder(okOrder({ lines: [{ tireId: tire.id, qty: 4, price: 1 }], total: 1, mountingPrice: 0 }));
    expect(r.ok).toBe(true);
    const [o] = await ctx.store.getOrders();
    const mount = full(tire) * 4;
    expect(o.lines).toEqual([{ tireId: tire.id, qty: 4, price: tire.price }]);
    expect(o.mountingPrice).toBe(mount);
    expect(o.total).toBe(tire.price * 4 + mount);
    expect(o.phone).toBe("+79211234567");
    expect(o.status).toBe("new");
    // страница заказа по личной ссылке и история статусов с датой
    expect(o.token).toMatch(/^[a-f0-9]{16}$/);
    expect(r.url).toBe(`/zakaz/${o.id}/${o.token}/`);
    expect(o.history?.[0].s).toBe("accepted");
  });

  it("без монтажа — монтаж 0; монтаж считается по каждому колесу своего диаметра", async () => {
    expect((await actions.createOrder(okOrder({ withMounting: false }))).ok).toBe(true);
    const big = catalog().filter((t) => totalQty(t) >= 1).sort((a, b) => b.diameter - a.diameter)[0];
    expect((await actions.createOrder(okOrder({ lines: [{ tireId: tire.id, qty: 1 }, { tireId: big.id, qty: 1 }] }))).ok).toBe(true);
    const [a, b] = await ctx.store.getOrders();
    expect(a.mountingPrice).toBe(0);
    expect(a.total).toBe(tire.price * 4);
    expect(b.mountingPrice).toBe(full(tire) + full(big));
  });

  it("доставка: цена зоны с сервера, без монтажа, адрес обязателен", async () => {
    const r = await actions.createOrder(okOrder({ withMounting: false, delivery: { zoneId: "z2", address: "ул. Типанова, 21" } }));
    expect(r.ok).toBe(true);
    const [o] = await ctx.store.getOrders();
    expect(o.delivery).toMatchObject({ zoneId: "z2", price: 1290 });
    expect(o.total).toBe(tire.price * 4 + 1290);
    expect((await actions.createOrder(okOrder({ withMounting: false, delivery: { zoneId: "nope", address: "ул. Типанова, 21" } }))).ok).toBe(false);
    expect((await actions.createOrder(okOrder({ withMounting: false, delivery: { zoneId: "z1", address: "" } }))).errors?.address).toBeDefined();
    expect((await actions.createOrder(okOrder({ withMounting: true, delivery: { zoneId: "z1", address: "ул. Типанова, 21" } }))).ok).toBe(false);
  });

  it("сборка колёс — своя цена по прайсу; неизвестная услуга отклоняется", async () => {
    expect((await actions.createOrder(okOrder({ mountingService: "assemble", mountingPrice: 1 }))).ok).toBe(true);
    const [o] = await ctx.store.getOrders();
    expect(o.mountingService).toBe("assemble");
    expect(o.mountingPrice).toBe(4 * mountForWheel(SEED_PRICES, "assemble", tireKind(tire), tire.diameter));
    expect(o.mountingPrice).toBeLessThan(full(tire) * 4);
    expect(o.total).toBe(tire.price * 4 + o.mountingPrice);
    expect((await actions.createOrder(okOrder({ mountingService: "free" }))).ok).toBe(false);
    // без монтажа услуга не сохраняется
    expect((await actions.createOrder(okOrder({ withMounting: false, mountingService: "assemble" }))).ok).toBe(true);
    expect((await ctx.store.getOrders())[1].mountingService).toBeUndefined();
  });

  it("пустой ввод и мусор", async () => {
    for (const input of [undefined, null, "x", {}, { lines: [] }]) {
      const r = await actions.createOrder(input);
      expect(r.ok).toBe(false);
    }
    expect(await ctx.store.getOrders()).toEqual([]);
  });

  it("неверный телефон", async () => {
    const r = await actions.createOrder(okOrder({ phone: "12345" }));
    expect(r.errors?.phone).toMatch(/российский телефон/);
  });

  it("нет согласия", async () => {
    const r = await actions.createOrder(okOrder({ consent: false }));
    expect(r.errors?.consent).toBe("Нужно согласие на обработку данных");
  });

  it("неизвестный товар", async () => {
    const r = await actions.createOrder(okOrder({ lines: [{ tireId: "X0", qty: 1 }] }));
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/больше не продаётся/);
  });

  it("qty больше остатка → ошибка", async () => {
    const avail = totalQty(small);
    const qty = avail + 1;
    const r = await actions.createOrder(okOrder({ lines: [{ tireId: small.id, qty }] }));
    expect(r.ok).toBe(false);
    if (qty <= 20) expect(r.message).toContain(`доступно только ${avail} шт`);
    expect(await ctx.store.getOrders()).toEqual([]);
  });

  it("qty вне 1..20 и дробное", async () => {
    for (const qty of [0, -1, 21, 1.5]) expect((await actions.createOrder(okOrder({ lines: [{ tireId: tire.id, qty }] }))).ok).toBe(false);
  });

  // БАГ: app/app/actions.ts:72-76 — остаток проверяется по каждой строке отдельно; две строки одного товара проходят.
  it("одна шина двумя строками больше остатка → ошибка", async () => {
    const avail = totalQty(small);
    const half = Math.ceil((avail + 1) / 2);
    const r = await actions.createOrder(okOrder({ lines: [{ tireId: small.id, qty: half }, { tireId: small.id, qty: half }] }));
    expect(r.ok).toBe(false);
  });

  it("неактивная точка получения", async () => {
    const pts = await ctx.store.getPoints();
    await ctx.store.savePoints(pts.map((p) => ({ ...p, active: p.id !== "yunona" })));
    const r = await actions.createOrder(okOrder());
    expect(r.errors?.pointId).toBe("Выберите точку");
  });

  it("rate limit: 5 заказов за 10 минут", async () => {
    for (let i = 0; i < 5; i++) await actions.createOrder({});
    const r = await actions.createOrder(okOrder());
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/Слишком много попыток/);
  });
});

describe("getBusy", () => {
  it("отбрасывает неверную дату и длинный pointId", async () => {
    expect(await actions.getBusy("yunona", "../../etc")).toEqual([]);
    expect(await actions.getBusy("x".repeat(41), TOMORROW)).toEqual([]);
  });
  it("возвращает занятые слоты", async () => {
    await actions.createBooking(empty, okBooking({ pointId: "yanino", time: "15:00" }));
    expect(await actions.getBusy("yanino", TOMORROW)).toEqual(["15:00"]);
  });
});
