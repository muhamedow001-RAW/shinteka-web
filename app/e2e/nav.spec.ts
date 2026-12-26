import { expect, test } from "@playwright/test";
import { noHorizontalScroll } from "./helpers";

test("десктоп: «Каталог шин» открывает мега-меню, ссылка ведёт на посадочную, Esc закрывает", async ({ page }) => {
  await page.goto("/");
  const btn = page.getByRole("button", { name: "Каталог шин" });
  const menu = page.locator("#catalog-menu");
  await expect(menu).toBeHidden();
  await btn.click();
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("link", { name: /Зимние шипованные/ })).toHaveAttribute("href", "/shiny/zimnie/shipovannye/");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await btn.click();
  await menu.getByRole("link", { name: "R16", exact: true }).click();
  await expect(page).toHaveURL(/\/shiny\/r16\/$/);
  await expect(menu).toBeHidden();
});

test("десктоп: жёлтая кнопка «Адреса шиномонтажа» в шапке, подвал с адресами точек", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("header").getByRole("link", { name: "Адреса шиномонтажа" })).toHaveAttribute("href", "/tochki/");
  // на внутренних страницах жёлтой остаётся только покупка, а разделы — одной строкой
  await page.goto("/shiny/zimnie/");
  await expect(page.locator("header").getByRole("link", { name: "Адреса шиномонтажа" })).toHaveCount(0);
  const bar = page.getByRole("navigation", { name: "Разделы" });
  await expect(bar.getByRole("link", { name: "Адреса точек" })).toBeVisible();
  expect((await bar.boundingBox())!.height).toBeLessThan(60);
  await expect(page.locator("a[href^='/zapis']")).toHaveCount(0);
  const footer = page.locator("footer");
  await expect(footer.locator(".ftr-h", { hasText: "Контакты" })).toBeVisible(); // не заголовок: в подвале h-теги ломают иерархию
  await expect(footer.locator(".ftr-addr li")).not.toHaveCount(0);
});

test("шины с установкой: 200, FAQ и цены", async ({ page }) => {
  const res = await page.goto("/shiny-s-ustanovkoy/");
  expect(res?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveText("Шины с установкой в Санкт-Петербурге");
  await expect(page.locator("table tr", { hasText: "R16" }).first()).toContainText("3 600");
});

test.describe("телефон 375px", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test("нижняя панель: каталог открывается на весь экран и закрывается; звонок и точки доступны", async ({ page }) => {
    await page.goto("/");
    const bar = page.getByRole("navigation", { name: "Основная навигация" });
    await expect(bar).toBeVisible();
    await expect(bar.getByRole("link", { name: "Позвонить" })).toHaveAttribute("href", /^tel:/);
    await expect(bar.getByRole("link", { name: "Точки" })).toHaveAttribute("href", "/tochki/");
    await bar.getByRole("button", { name: "Каталог" }).click();
    const menu = page.locator("#catalog-menu");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link", { name: "Шиномонтаж", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Закрыть меню" }).click();
    await expect(menu).toBeHidden();
    await expect(page.locator("header").getByRole("link", { name: /Позвонить/ })).toBeVisible();
    await noHorizontalScroll(page);
  });
});

test("страница бренда: описание из каталога, модели, поиск только по бренду; все бренды", async ({ page }) => {
  await page.goto("/shiny/ikon/");
  await expect(page.locator("h1")).toHaveText("Шины Ikon в Санкт-Петербурге");
  await expect(page.getByRole("heading", { name: "Модели Ikon" })).toBeVisible();
  await expect(page.locator(".brand-card")).toContainText("Моделей");
  await page.locator(".pick > summary").click();
  await page.locator("form.picker #ps").selectOption("zimnie");
  await page.locator("form.picker").getByRole("button", { name: "Подобрать" }).click();
  await expect(page).toHaveURL(/\/shiny\/zimnie\/ikon\/205-55-r16\/$/);
  await expect(page.locator("article.tc").first()).toContainText("Ikon");

  await page.goto("/brendy/");
  await expect(page.locator("h1")).toHaveText("Бренды шин");
  await page.locator(".brand-index a", { hasText: "Cordiant" }).click();
  await expect(page).toHaveURL(/\/shiny\/cordiant\/$/);
});

test("без настроек в админке счётчиков на сайте нет; админку нельзя открыть во фрейме", async ({ page }) => {
  const res = await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  expect(await page.locator("#metrika-init, #gtag-init, #vk-pixel-init, #calltracking").count()).toBe(0);
  expect(res?.headers()["content-security-policy"]).toContain("frame-ancestors 'self' https://metrika.yandex.ru");
  const adm = await page.request.get("/admin/vhod/");
  expect(adm.headers()["x-frame-options"]).toBe("DENY");
});

test("вопросы и ответы: короткий ответ, разметка Article, источники, подборка шин; блог; редакция", async ({ page }) => {
  await page.goto("/voprosy/");
  await expect(page.locator("h1")).toHaveText("Вопросы и ответы");
  await page.locator(".qa-item", { hasText: "Какая минимальная глубина протектора" }).click();
  await expect(page).toHaveURL(/\/voprosy\/minimalnaya-glubina-protektora\/$/);
  await expect(page.locator(".qa-answer")).toContainText("1,6 мм");
  const types = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t)["@type"]);
  expect(types).toContain("Article");
  expect(await page.locator(".qa-sources li").count()).toBeGreaterThan(0);
  expect(await page.locator(".qa-shop article.tc").count()).toBeGreaterThan(0);

  await page.goto("/blog/");
  await page.locator(".blog-card").first().click();
  await expect(page).toHaveURL(/\/blog\/[a-z0-9-]+\/$/);
  expect((await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t)["@type"])).toContain("BlogPosting");

  expect((await page.goto("/sovety/minimalnaya-glubina-protektora/"))?.status()).toBe(404);
  await page.goto("/redakciya/");
  await expect(page.locator("h1")).toHaveText("Как мы готовим и проверяем материалы");
});

test("152-ФЗ: политика и согласие открываются из подвала и корзины; без счётчиков баннера cookie нет", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".cookie-bar")).toHaveCount(0);
  await page.locator("footer").getByRole("link", { name: "Политика обработки данных" }).click();
  await expect(page).toHaveURL(/\/politika\/$/);
  await expect(page.locator("h1")).toHaveText("Политика обработки персональных данных");
  await expect(page.locator("main")).toContainText("Сервисы статистики не подключены");
  await page.getByRole("link", { name: "согласие на обработку персональных данных" }).first().click();
  await expect(page).toHaveURL(/\/soglasie\/$/);
  await expect(page.locator("main")).toContainText("Срок и отзыв");
});

test("партнёрам: три формата с «Подробнее», заявка с несколькими форматами принимается", async ({ page }) => {
  await page.goto("/");
  await page.locator(".hdr-links").getByRole("link", { name: "Партнёрам" }).click();
  await expect(page).toHaveURL(/\/partneram\/$/);
  for (const h of ["Продавайте шины без склада", "Пункт выдачи шин", "Передавайте клиентов"]) await expect(page.getByRole("heading", { level: 2, name: h })).toBeVisible();
  // проценты — мелко в таблице сумм с комплекта (владелец 23.12), шаги — в «Как это работает»
  await expect(page.locator("#punkt-vydachi .b2b-money")).toContainText("1,25 %");
  const more = page.locator("#punkt-vydachi details.pf-more");
  await more.locator("summary").click();
  await expect(more).toContainText("Мы привозим шины к вам за 1–2 дня");
  await expect(page.locator("main")).not.toContainText("17%");
  const f = page.locator("form.partner-form");
  await f.getByRole("button", { name: "Отправить заявку" }).click(); // без формата браузер не отправит — поля required
  await f.getByLabel("Продаю шины без склада").check();
  await f.getByLabel("Пункт выдачи шин").check();
  await f.getByLabel("Имя").fill("Тест Партнёр");
  await f.getByLabel("Телефон").fill("+7 911 000-00-00");
  await f.getByLabel("Точка и адрес").fill("Шиномонтаж, СПб, ул. Тестовая, 1");
  await f.getByLabel(/Согласен/).check();
  await f.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByRole("status")).toContainText("принята");
});

test("главная по сезону: из рекламы ?season=letnie — летний акцент, каноникал на главную", async ({ page }) => {
  await page.goto("/?season=letnie");
  await expect(page.locator("h1")).toHaveText("Летние шины в Санкт-Петербурге — с монтажом в день покупки");
  await expect(page.getByRole("heading", { name: "Летние шины в наличии" })).toBeVisible();
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toMatch(/\/$/);
  await page.goto("/?season=vse");
  await expect(page.locator("h1")).toHaveText("Зимние и летние шины в Санкт-Петербурге — с монтажом в день покупки");
});

test("главная без сигнала — общий заголовок; с рекламы по фразе — заголовок, подбор и подборка под фразу", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("Зимние и летние шины в Санкт-Петербурге — с монтажом в день покупки");
  await page.goto("/?utm_source=yandex&utm_medium=cpc&utm_term=" + encodeURIComponent("зимние шины 205/55 r16"));
  await expect(page.locator("h1")).toHaveText("Зимние шины 205/55 R16 в Санкт-Петербурге — с монтажом в день покупки");
  await expect(page.getByRole("heading", { name: "Зимние шины 205/55 R16 в наличии" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Все подходящие шины →" })).toHaveAttribute("href", "/shiny/zimnie/205-55-r16/");
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toMatch(/\/$/);
});

test("партнёрам: подсказка про фокус на СПб при вводе другого города", async ({ page }) => {
  await page.goto("/partneram/");
  const city = page.locator("#pa");
  await city.focus();
  await expect(page.locator(".city-hint")).toContainText("фокус сейчас — Санкт-Петербург");
  await city.fill("Казань, ул. Баумана, 1");
  await expect(page.locator(".city-hint.on")).toContainText("пока только в Санкт-Петербурге");
  await city.fill("Санкт-Петербург, ул. Руставели, 5");
  await expect(page.locator(".city-hint.on")).toHaveCount(0);
});
