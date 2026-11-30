import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      // модули с `import "server-only"` в тестах грузятся как обычные
      { find: /^server-only$/, replacement: r("./tests/server-only.ts") },
      { find: /^@\//, replacement: r("./") },
    ],
  },
  test: {
    environment: "node",
    env: { TRUST_PROXY: "1" }, // тесты имитируют работу за nginx
    include: ["tests/**/*.test.ts"],
    restoreMocks: true,
    unstubEnvs: true,
  },
});
