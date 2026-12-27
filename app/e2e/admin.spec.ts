import { expect, test, type Page } from "@playwright/test";
import { openWinterCard } from "./helpers";

// Каркас админки (этап 1 редизайна): своё приложение без шапки сайта, меню по группам, поиск Ctrl+K, телефон.
// Вход один на весь файл: у входа лимит 5 попыток за 15 минут.
test.describe.configure({ mode: "serial" });

let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await page.goto("/admin/vhod/");
  // на странице входа меню админки нет
  await expect(page.locator(".adm-side")).toHaveCount(0);
  await page.getByLabel("Пароль").fill("e2e-admin-password"); // тестовый пароль из playwright.config, не рабочий
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/admin\/$/);
});
test.afterAll(async () => page.close());

test("админка без шапки сайта: меню по группам, верхняя панель, ссылка на сайт", async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/");
  await expect(page.locator(".hdr, .ftr, .tabbar, .secbar")).toHaveCount(0);
  const side = page.getByRole("complementary", { name: "Разделы админки" });
  for (const g of ["Главное", "Продажи и клиенты", "Каталог и услуги", "Контент и бизнес", "Система"]) await expect(side.getByText(g, { exact: true })).toBeVisible();
  await expect(side.getByRole("link", { name: "Сводка" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Открыть сайт" })).toHaveAttribute("target", "_blank");

  await side.getByRole("link", { name: "Цены на услуги" }).click();
  await expect(page).toHaveURL(/\/admin\/ceny\/$/);
  await expect(page.locator(".adm-title")).toHaveText("Цены на услуги");
  await expect(page.getByRole("link", { name: "На сайте" })).toHaveAttribute("href", "/shinomontazh/ceny/");

  // свернуть меню — остаются иконки, состояние помнится после перезагрузки
  await page.getByRole("button", { name: "Свернуть меню" }).click();
  await expect(page.locator(".adm-app")).toHaveClass(/is-collapsed/);
  await page.reload();
  await expect(page.locator(".adm-app")).toHaveClass(/is-collapsed/);
  await expect(side.getByRole("link", { name: "Заказы" })).toBeVisible(); // подпись — во всплывающей подсказке
  await page.getByRole("button", { name: "Развернуть меню" }).click();
  await expect(page.locator(".adm-app")).not.toHaveClass(/is-collapsed/);
});

test("поиск Ctrl+K: раздел с клавиатуры, бренд, размер на сайте", async () => {
  await page.goto("/admin/");
  await page.keyboard.press("Control+k");
  const box = page.getByRole("dialog", { name: "Поиск по админке" });
  await expect(box).toBeVisible();
  await page.keyboard.type("зоны доставки");
  await expect(box.getByRole("option").first()).toContainText("Доставка");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/dostavka\/$/);
  await expect(box).toHaveCount(0);

  await page.getByRole("button", { name: /Поиск по админке/ }).click();
  await page.keyboard.type("kumho");
  await expect(page.getByRole("option", { name: /Kumho/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Поиск по админке" })).toHaveCount(0);

  await page.keyboard.press("Control+k");
  await page.keyboard.type("205 55 16");
  await expect(page.getByRole("option", { name: /Шины 205\/55 R16/ })).toBeVisible();
});

test("телефон: меню выезжает, без горизонтальной прокрутки", async () => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/admin/zakazy/");
  const side = page.getByRole("complementary", { name: "Разделы админки" });
  await expect(side).not.toBeInViewport();
  await page.getByRole("button", { name: "Меню", exact: true }).click();
  await expect(side).toBeInViewport();
  await side.getByRole("link", { name: "Звонки" }).click();
  await expect(page).toHaveURL(/\/admin\/zvonki\/$/);
  await expect(side).not.toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("цены: сумма операций на лету, расхождение в ячейке, «= сумма», несохранённые правки, сохранение и откат", async () => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/ceny/");
  await expect(page.locator("form[data-ready]")).toHaveCount(1);
  const note = page.locator(".adm-note");
  await expect(note).toContainText("Итог не равен сумме операций");
  const before = Number((await note.textContent())!.match(/в (\d+)/)![1]);
  await expect(page.getByText("Изменений нет")).toBeVisible();

  // правим операцию — сумма пересчитывается сразу, кнопка сохранения подсвечена
  const table = page.locator("section.panel").first();
  const sumCell = table.locator(".adm-sum-row td").nth(1);
  const was = Number((await sumCell.textContent())!.replace(/\D/g, ""));
  const cell = table.locator("tbody tr").first().locator("input").first();
  const v = Number(await cell.inputValue());
  await cell.fill(String(v + 100)); // первая правка после загрузки — раньше терялась
  await expect(sumCell).toHaveText((was + 100).toLocaleString("ru-RU"));
  await expect(page.getByText("Есть несохранённые изменения")).toBeVisible();

  // уход со страницы с правками — предупреждение; «Отмена» оставляет на странице
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("complementary", { name: "Разделы админки" }).getByRole("link", { name: "Доставка" }).click();
  await expect(page).toHaveURL(/\/admin\/ceny\/$/);

  // итог этой колонки теперь не равен сумме — подсвечен; «= сумма» подставляет её в итог
  await expect(page.locator(".adm-mis")).toHaveCount(before + 1);
  const total = table.locator(".adm-total-row input").first();
  await table.locator(".adm-total-row td").nth(1).getByRole("button", { name: /Подставить сумму операций/ }).click();
  await expect(total).toHaveValue(String(was + 100));
  await expect(page.locator(".adm-mis")).toHaveCount(before);

  await page.getByRole("button", { name: "Сохранить прайс" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Прайс сохранён" })).toBeVisible();
  await expect(page.getByText("Изменений нет")).toBeVisible();

  // версия до сохранения — в списке; откат возвращает исходный прайс (остальные тесты считают по нему)
  await page.reload();
  await expect(page.locator("form[data-ready]")).toHaveCount(1);
  await expect(total).toHaveValue(String(was + 100));
  // суммы в статьях за прайсом не меняются — админка показывает, где осталась прежняя
  const stale = page.locator("#stati");
  await expect(stale).toContainText("В статьях осталась прежняя цена");
  await expect(stale.locator('a[href^="/admin/teksty/stati/"]').first()).toBeVisible();
  await expect(stale).toContainText(`${was} ₽ → ${was + 100} ₽`);
  await page.locator(".adm-versions summary").click();
  const rows = page.locator(".adm-versions tbody tr");
  await expect(rows.first()).toContainText("значени");
  page.once("dialog", (d) => d.accept());
  await rows.last().getByRole("button", { name: "Откатить" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Версия возвращена" })).toBeVisible();
  await page.reload();
  await expect(total).toHaveValue(String(was));
  await expect(cell).toHaveValue(String(v));
  await expect(page.locator(".adm-mis")).toHaveCount(before);
  await expect(page.locator("#stati")).toHaveCount(0); // прайс прежний — список пуст
});

test("сводка и заказы: новый заказ в «Требует внимания», фильтр, поиск по телефону, следующий шаг в один клик", async ({ browser }) => {
  // покупатель оформляет заказ на сайте (отдельная вкладка без входа в админку)
  const shop = await browser.newPage();
  await openWinterCard(shop);
  await shop.locator(".pdp-buy").getByRole("button", { name: /В корзину · 4 шт/ }).click();
  await shop.goto("/korzina/");
  await shop.locator("#cn").fill("Админ Проверка");
  await shop.locator("#ct").fill("+7 921 777-66-55");
  await shop.getByLabel("Согласен на обработку персональных данных").check();
  await shop.getByRole("button", { name: /Оформить заказ/ }).click();
  const id = (await shop.getByRole("status").textContent())!.match(/Заказ (W[0-9A-Z]+)/)![1];
  await shop.close();

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/");
  await expect(page.locator(".adm-kpi").filter({ hasText: "Новые заказы" })).toHaveClass(/warn/);
  const todo = page.locator(".adm-todo").getByRole("link", { name: new RegExp(`Заказ ${id}`) });
  await expect(todo).toBeVisible();
  await expect(page.locator(".adm-healths")).toContainText("Tires Sync");
  await todo.click();
  await expect(page).toHaveURL((u) => u.pathname === "/admin/zakazy/" && u.search === "?status=new" && u.hash === `#order-${id}`);
  await expect(page.locator(`#order-${id}`)).toBeVisible();

  // поиск по последним цифрам телефона, с «8» вместо «+7»
  await page.goto("/admin/zakazy/");
  await page.getByRole("searchbox", { name: "Поиск по списку" }).fill("8 921 777");
  await page.getByRole("button", { name: "Найти" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  const row = page.locator(`#order-${id}`);
  await expect(row).toContainText("Админ Проверка");

  // один клик — следующий шаг; статус и счётчик в меню обновились
  await row.getByRole("button", { name: "Оформлен" }).click();
  await expect(page.getByRole("status").filter({ hasText: `Заказ ${id}: «Заказ оформлен»` })).toBeVisible();
  await expect(row.getByRole("combobox", { name: "Статус" })).toHaveValue("confirmed");
  await expect(row.getByRole("button", { name: "Привезли на точку" })).toBeVisible();
  await page.goto("/admin/zakazy/?status=confirmed");
  await expect(page.locator(`#order-${id}`)).toBeVisible();
  await expect(page.getByRole("link", { name: /Заказ оформлен/ })).toHaveAttribute("aria-current", "true");
});

test("редактор описаний брендов: несохранённое, сохранение со статусом, версии", async () => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/brendy/");
  await expect(page.locator(".adm-app[data-ready]")).toHaveCount(1);
  const first = page.locator("details.hb").first();
  await first.evaluate((d) => ((d as HTMLDetailsElement).open = true));
  const tagline = first.getByLabel("Строка под заголовком");
  await expect(page.getByText("Изменений нет")).toBeVisible();
  await tagline.fill("Проверочная строка e2e");
  await expect(page.getByText("Есть несохранённые изменения")).toBeVisible();
  await page.getByRole("button", { name: "Сохранить описания" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Сохранено|сохранен/i })).toBeVisible();
  await expect(page.getByText("Изменений нет")).toBeVisible();
  // откат к версии до правки — описания как были
  await page.reload();
  await page.locator(".adm-versions summary").click();
  page.once("dialog", (d) => d.accept());
  await page.locator(".adm-versions tbody tr").first().getByRole("button", { name: "Откатить" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Версия возвращена" })).toBeVisible();
  await page.reload();
  await page.locator("details.hb").first().evaluate((d) => ((d as HTMLDetailsElement).open = true));
  await expect(page.locator("details.hb").first().getByLabel("Строка под заголовком")).not.toHaveValue("Проверочная строка e2e");
});

test("интеграции и синхронизация: Tires Sync, каналы уведомлений без ключей в браузере", async () => {
  await page.goto("/admin/integracii/");
  await expect(page.getByRole("heading", { name: "Интеграции и синхронизация" })).toBeVisible();
  await expect(page.locator("#tires-sync")).toContainText("Не подключён"); // в тестах Tires Sync выключен
  await expect(page.locator("#kanaly")).toContainText("SMS покупателям");
  await expect(page.locator("#kanaly")).toContainText("не подключено");
  expect(await page.content()).not.toMatch(/bot\d+:|TELEGRAM_BOT_TOKEN=/);
});

test("посты в канал: выключено, очередь видна", async () => {
  await page.goto("/admin/integracii/");
  const box = page.locator("#posty");
  await expect(box).toContainText("не подключён");
  await expect(box.locator("ol > li")).toHaveCount(7);
  await box.locator("ol > li summary").nth(1).click();
  await expect(box.locator("ol > li").nth(1)).toContainText("₽");
  // картинка к посту рисуется и в собранном сайте: шрифты на месте
  const src = await box.locator("ol > li").nth(1).locator("img").first().getAttribute("src");
  const img = await page.request.get(src!);
  expect(img.status()).toBe(200);
  expect(img.headers()["content-type"]).toBe("image/png");
  expect((await img.body()).length).toBeGreaterThan(20_000);
});

test("доступы: смена пароля — проверки, старый пароль больше не входит, новый входит", async ({ browser }) => {
  await page.goto("/admin/dostupy/");
  const form = page.locator("form[data-ready]");
  await expect(form).toHaveCount(1);
  await page.getByLabel("Текущий пароль").fill("не тот пароль");
  await page.getByLabel("Новый пароль", { exact: true }).fill("123");
  await page.getByLabel("Новый пароль ещё раз").fill("456");
  await page.getByRole("button", { name: "Сменить пароль" }).click();
  await expect(page.getByText("Текущий пароль не подходит")).toBeVisible();
  await expect(page.getByText("Не короче 10 символов", { exact: true })).toBeVisible();
  await expect(page.getByText("Пароли не совпадают")).toBeVisible();

  await page.getByLabel("Текущий пароль").fill("e2e-admin-password");
  await page.getByLabel("Новый пароль", { exact: true }).fill("новый пароль для e2e");
  await page.getByLabel("Новый пароль ещё раз").fill("новый пароль для e2e");
  await page.getByRole("button", { name: "Сменить пароль" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Пароль изменён" })).toBeVisible();
  await page.goto("/admin/"); // эта сессия осталась
  await expect(page.locator(".adm-side")).toBeVisible();

  const other = await browser.newPage();
  await other.goto("/admin/vhod/");
  await other.getByLabel("Пароль").fill("e2e-admin-password");
  await other.getByRole("button", { name: "Войти" }).click();
  await expect(other.getByRole("alert").filter({ hasText: "Неверный пароль" })).toBeVisible();
  await other.getByLabel("Пароль").fill("новый пароль для e2e");
  await other.getByRole("button", { name: "Войти" }).click();
  await expect(other).toHaveURL(/\/admin\/$/);
  await other.close();
});

test("статьи: рубрики, фильтр и поиск (только чтение — статьи в рабочей папке контента)", async () => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/stati/");
  await expect(page.getByRole("heading", { name: "Статьи: советы, вопросы, блог" })).toBeVisible();
  const rows = page.locator("tbody tr");
  const total = await rows.count();
  expect(total).toBeGreaterThan(5);
  await page.getByRole("navigation", { name: "Рубрика" }).getByRole("link", { name: /Вопросы и ответы/ }).click();
  await expect(page).toHaveURL(/r=voprosy/);
  await expect(page.locator("tbody td:nth-child(2)").first()).toHaveText("Вопросы и ответы");
  // поиск сохраняет рубрику
  await page.getByRole("searchbox", { name: "Поиск по списку" }).fill("давление");
  await page.getByRole("button", { name: "Найти" }).click();
  await expect(page).toHaveURL(/r=voprosy/);
  await expect(page).toHaveURL(/q=/);
  expect(await rows.count()).toBeLessThan(total);
  for (const t of await page.locator("tbody td:first-child a").allTextContents()) expect(t.toLowerCase()).toMatch(/давлен|качат|шин/);
});

test("версия сайта 2: переключение в админке, товарные разделы вместо «Адресов шиномонтажа», обратно на версию 1", async ({ browser }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/glavnaya/");
  await expect(page.locator(".adm-app[data-ready]")).toHaveCount(1);
  await page.getByText("Версия 2", { exact: true }).click();
  await page.getByRole("button", { name: "Сохранить версию и разделы" }).click();
  await expect(page.getByRole("status").filter({ hasText: "на сайте версия 2" })).toBeVisible();

  const shop = await browser.newPage();
  await shop.goto("/");
  await expect(shop.getByRole("link", { name: "Адреса шиномонтажа" })).toHaveCount(0);
  const bar = shop.getByRole("navigation", { name: "Разделы" });
  await expect(bar.getByRole("link", { name: "Шипованные" })).toBeVisible();
  await expect(bar.getByRole("link", { name: "Бренды" })).toBeVisible();
  await expect(bar.getByRole("link", { name: "Адреса точек" })).toHaveCount(0);
  await expect(shop.getByRole("complementary", { name: "Как купить" })).toBeVisible();
  await expect(shop.getByRole("heading", { name: "Получение и оплата" })).toBeVisible();
  await shop.close();

  // вернуть версию 1 — остальные тесты проверяют её
  await page.reload();
  await expect(page.locator(".adm-app[data-ready]")).toHaveCount(1);
  await page.getByText("Версия 1", { exact: true }).click();
  await page.getByRole("button", { name: "Сохранить версию и разделы" }).click();
  await expect(page.getByRole("status").filter({ hasText: "на сайте версия 1" })).toBeVisible();
});

const openTexts = async (id: string) => {
  await page.goto(`/admin/teksty/${id}/`);
  await expect(page.locator(".adm-app[data-ready]")).toHaveCount(1);
};
const block = (name: string) => page.locator(".hb").filter({ has: page.locator(".tx-open b", { hasText: new RegExp(`^${name}$`) }) });
const save = async (msg: string | RegExp = "на сайте уже новый текст") => {
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.locator(".adm-savebar.is-dirty")).toHaveCount(0); // всплывающее сообщение могло остаться от прошлого раза
  await expect(page.locator(".adm-toast").filter({ hasText: msg }).last()).toBeVisible();
};

test("тексты: открыл страницу → изменил → предпросмотр → увидел на сайте → вернул как было", async ({ browser }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/admin/teksty/");
  await page.getByRole("link", { name: /Доставка и оплата/ }).click();
  await expect(page).toHaveURL(/\/admin\/teksty\/dostavka\/$/);
  await expect(page.locator(".adm-app[data-ready]")).toHaveCount(1);
  await block("Начало страницы").getByRole("button").first().click();
  const h1 = page.getByRole("textbox", { name: "Главный заголовок", exact: true });
  const was = await h1.inputValue();
  const evil = 'Доставка <img src=x onerror="window.__xss=1"> **быстро** [цены](/shinomontazh/ceny/)';
  await h1.fill(evil);

  // предпросмотр показывает правку, а сайт ещё прежний
  const frame = page.frameLocator("iframe[title='Предпросмотр страницы']");
  await expect(frame.locator("h1")).toContainText("быстро", { timeout: 15_000 });
  const shop = await browser.newPage();
  await shop.goto("/dostavka/");
  await expect(shop.locator("h1")).toHaveText(was);

  await save();
  await shop.reload();
  await expect(shop.locator("h1")).toContainText('<img src=x onerror="window.__xss=1">'); // HTML — просто буквы
  await expect(shop.locator("h1 img")).toHaveCount(0);
  await expect(shop.locator("h1 b")).toHaveText("быстро");
  await expect(shop.locator("h1 a")).toHaveAttribute("href", "/shinomontazh/ceny/");
  expect(await shop.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

  // опасная ссылка не сохраняется
  await h1.fill("Доставка [тут](javascript:alert)");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.locator(".tx-err")).toContainText("не подходит");
  await shop.reload();
  await expect(shop.locator("h1 b")).toHaveText("быстро");

  // пустое обязательное поле — прежний текст, страница цела
  await h1.fill("");
  await save("Ничего не изменилось");
  await expect(h1).toHaveValue(evil);
  await shop.reload();
  await expect(shop.locator("h1 b")).toHaveText("быстро");

  // история и возврат
  await page.locator("[data-history] summary").click();
  await expect(page.locator(".tx-history > li")).toHaveCount(1);
  await expect(page.locator(".tx-diff").first()).toContainText("Начало страницы → Главный заголовок");
  page.once("dialog", (d) => d.accept());
  await page.locator(".tx-history").getByRole("button", { name: "Вернуть как было" }).first().click();
  await expect(h1).toHaveValue(was);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Вернуть исходные тексты страницы" }).click();
  await expect(h1).toHaveValue(was);
  await shop.reload();
  await expect(shop.locator("h1")).toHaveText(was);
  await shop.close();
});

test("тексты главной: скрыть и переставить блок, свой блок, всё вернуть", async ({ browser }) => {
  await openTexts("glavnaya");
  await page.getByRole("button", { name: "Скрыть блок «Бренды»" }).click();
  await page.getByRole("button", { name: "+ Добавить блок с текстом" }).click();
  await page.getByRole("textbox", { name: "Заголовок", exact: true }).fill("Проба блока");
  await page.getByRole("textbox", { name: "Подпись кнопки (можно без неё)", exact: true }).fill("Все точки");
  await page.getByRole("textbox", { name: "Куда ведёт кнопка", exact: true }).fill("/tochki/");
  await page.getByRole("button", { name: "Поднять блок «Проба блока»" }).click();
  await save();
  const shop = await browser.newPage();
  await shop.goto("/");
  await expect(shop.getByRole("heading", { name: "Проба блока" })).toBeVisible();
  await expect(shop.locator(".home-text a")).toHaveAttribute("href", "/tochki/");
  await expect(shop.locator(".brand-row")).toHaveCount(0);
  await page.locator("[data-history] summary").click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Вернуть исходные тексты страницы" }).click();
  await expect(page.locator(".adm-toast").filter({ hasText: "Вернули как было" })).toBeVisible();
  await shop.reload();
  await expect(shop.getByRole("heading", { name: "Проба блока" })).toHaveCount(0);
  await expect(shop.locator(".brand-row")).toBeVisible();
  await shop.close();
});

test("общий телефон меняется сразу в шапке, подвале и текстах", async ({ browser }) => {
  await openTexts("obshee");
  await block("Телефоны").getByRole("button").first().click();
  const tel = page.locator("#tx-contacts-phone");
  const was = await tel.inputValue();
  await tel.fill("8 999 000-11-22");
  await save();
  const shop = await browser.newPage();
  await shop.goto("/kontakty/");
  await expect(shop.locator(".hdr a[href='tel:+79990001122']").first()).toBeAttached();
  await expect(shop.locator("main a[href='tel:+79990001122']").first()).toBeVisible();
  await expect(shop.locator(".ftr a[href='tel:+79990001122']")).toHaveCount(1);
  await tel.fill(was);
  await save();
  await shop.reload();
  await expect(shop.locator("a[href='tel:+79990001122']")).toHaveCount(0);
  await shop.close();
});

test("статья правится в том же редакторе", async ({ browser }) => {
  await page.goto("/admin/teksty/?q=давление");
  await page.locator(".tx-articles a").first().click();
  await expect(page).toHaveURL(/teksty\/stati\//);
  await expect(page.locator(".adm-app[data-ready]")).toHaveCount(1);
  const href = await page.getByRole("link", { name: "Открыть на сайте ↗" }).getAttribute("href");
  await block("Заголовок и короткий ответ").getByRole("button").first().click();
  const h1 = page.getByRole("textbox", { name: "Главный заголовок", exact: true });
  const was = await h1.inputValue();
  await h1.fill("Проба заголовка статьи");
  await save();
  const shop = await browser.newPage();
  await shop.goto(href!);
  await expect(shop.locator("h1")).toHaveText("Проба заголовка статьи");
  await h1.fill(was);
  await save();
  await shop.reload();
  await expect(shop.locator("h1")).toHaveText(was);
  await shop.close();
});

test("тексты: две вкладки и закончившийся вход не стирают набранное", async ({ browser }) => {
  await openTexts("garantiya");
  await block("Начало страницы").getByRole("button").first().click();
  const h1 = page.getByRole("textbox", { name: "Главный заголовок", exact: true });
  const was = await h1.inputValue();
  const ctx = await browser.newContext({ storageState: await page.context().storageState() });
  const other = await ctx.newPage();
  await other.goto("/admin/teksty/garantiya/");
  await expect(other.locator(".adm-app[data-ready]")).toHaveCount(1);
  await other.locator(".hb", { hasText: "Начало страницы" }).getByRole("button").first().click();
  await other.getByRole("textbox", { name: "Главный заголовок", exact: true }).fill("Из другой вкладки");
  await other.getByRole("button", { name: "+ Добавить блок с текстом" }).click();
  await other.getByRole("textbox", { name: "Заголовок", exact: true }).fill("Чужой блок");
  await other.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(other.locator(".adm-toast").last()).toContainText("уже новый текст");
  await ctx.close();

  await h1.fill("Из этой вкладки");
  await page.getByRole("button", { name: "+ Добавить блок с текстом" }).click();
  await page.getByRole("textbox", { name: "Заголовок", exact: true }).fill("Мой блок");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.locator(".tx-err")).toContainText("Из другой вкладки");
  await expect(h1).toHaveValue("Из этой вкладки");
  await expect(page.locator(".tx-open b", { hasText: /^(Мой|Чужой) блок$/ })).toHaveCount(2); // оба целы

  // вход закончился: кука пропала, затем — кука есть, но недействительна
  const cookies = await page.context().cookies();
  const bad = cookies.map((c) => (c.name === "shk_admin" ? { ...c, value: "admin.1.0.x" } : c));
  for (const set of [cookies.filter((c) => c.name !== "shk_admin"), bad]) {
    await page.context().clearCookies();
    if (set.length) await page.context().addCookies(set);
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.locator(".adm-toast").last()).toContainText("Текст остался на экране");
    await expect(page).toHaveURL(/teksty\/garantiya/);
    await expect(h1).toHaveValue("Из этой вкладки");
  }
  await page.context().clearCookies();
  await page.context().addCookies(cookies);
  await save();
  await expect(page.locator(".tx-open b", { hasText: /^(Мой|Чужой) блок$/ })).toHaveCount(2);
  await page.locator("[data-history] summary").click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Вернуть исходные тексты страницы" }).click();
  await expect(h1).toHaveValue(was);
});

test("предпросмотр открывается у каждой страницы", async () => {
  test.setTimeout(180_000);
  await page.goto("/admin/teksty/");
  const ids = (await page.locator(".tx-groups a[href^='/admin/teksty/']").evaluateAll((l) => l.map((a) => a.getAttribute("href")!.split("/")[3]))).filter((x) => x !== "zakaz");
  expect(ids.length).toBeGreaterThan(35);
  for (const id of ids) {
    const r = await page.request.get(`/prosmotr/${id}/`);
    expect(r.status(), id).toBe(200);
    expect(r.headers()["x-robots-tag"], id).toContain("noindex");
    const html = await r.text();
    expect(html, id).toMatch(/<h1|показать нечего/);
  }
});

test("тексты: без входа — ни редактора, ни предпросмотра", async ({ request }) => {
  for (const u of ["/admin/teksty/", "/admin/teksty/dostavka/", "/prosmotr/dostavka/"]) {
    const r = await request.get(u, { maxRedirects: 0 });
    expect([307, 302, 308], u).toContain(r.status());
    expect(r.headers().location).toContain("/admin/vhod");
    // поддельная кука проходит первый рубеж, но не проверку подписи
    const f = await request.get(u, { headers: { cookie: "shk_admin=podelka" } });
    expect(f.url(), u).toContain("/admin/vhod");
  }
});

test("выход возвращает на страницу входа", async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/");
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page).toHaveURL(/\/admin\/vhod\/$/);
  await page.goto("/admin/zakazy/");
  await expect(page).toHaveURL(/\/admin\/vhod\/$/);
});
