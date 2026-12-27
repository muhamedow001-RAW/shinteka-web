import { defineConfig, devices } from "@playwright/test";

// E2E_PART=2 — вторая половина тестов рядом с первой (npm run test:e2e:parts): своя сборка, порт, данные и отчёты, общего ничего нет
const PART = process.env.E2E_PART === "2" ? "2" : "";
const PORT = PART ? 3201 : 3200;
const URL = `http://localhost:${PORT}`;
// E2E_DEV=1 — гонять против `next dev` (быстрее локально; в CI всегда build + start)
const dev = process.env.E2E_DEV === "1";

export default defineConfig({
  testDir: "./e2e",
  outputDir: `test-results${PART}`,
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false, // общие файлы app/data/*.json и общий лимит запросов на IP
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never", outputFolder: `playwright-report${PART}` }]],
  timeout: 60_000,
  use: {
    baseURL: URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: dev ? `npx next dev -p ${PORT}` : `npx next build && npx next start -p ${PORT}`,
    url: URL,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    // внешние каналы в тестах выключены: пустые значения не перекрываются .env.local —
    // тестовые заказы не шлют владельцу Telegram, покупателю SMS и сообщения ботов; Tires Sync выключен, каталог — демо
    env: { NEXT_DIST_DIR: `.next-e2e${PART}`, NEXT_PUBLIC_SITE_URL: URL, TELEGRAM_BOT_TOKEN: "", TELEGRAM_CHAT_ID: "", TELEGRAM_SHOP_BOT_TOKEN: "", TELEGRAM_POLL: "", SOCIAL: "", MAX_BOT_TOKEN: "", SMS_RU_API_ID: "", TS_API_URL: "", TS_API_KEY: "", CATALOG_SOURCE: "demo", SHINTEKA_DATA_DIR: `data-e2e${PART}`, ADMIN_PASSWORD: "e2e-admin-password", ADMIN_SECRET: "e2e-only-secret-0123456789-abcdefghijklmnop" },
    stdout: "ignore",
    stderr: "pipe",
  },
});
