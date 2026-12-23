import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "@": path("./"),
      // Next.js provides this guard at build time; tests only need it to import cleanly.
      "server-only": path("./tests/unit/empty.ts"),
    },
  },
  test: { include: ["tests/unit/**/*.test.{ts,tsx}"], restoreMocks: true, unstubGlobals: true, unstubEnvs: true },
});
