// Все e2e двумя независимыми половинами одновременно: node scripts/e2e-parts.mjs (из web/app, под with-test-lock.sh)
// Файлы делит сам Playwright (--shard), поэтому новый тест попадёт в одну из половин без правок здесь.
import { spawn } from "node:child_process";
const run = (n) => new Promise((done) => {
  let out = "";
  const p = spawn(process.execPath, ["node_modules/@playwright/test/cli.js", "test", `--shard=${n}/2`], { env: { ...process.env, E2E_PART: String(n) } });
  p.stdout.on("data", (d) => (out += d));
  p.stderr.on("data", (d) => (out += d));
  p.on("close", (code) => { console.log(`== часть ${n}: ${code === 0 ? "ок" : "ОШИБКИ"}\n${out}`); done(code ?? 1); });
});
process.exitCode = Math.max(...(await Promise.all([run(1), run(2)])));
