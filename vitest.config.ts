import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  test: {
    // Logique métier pure : environnement Node, pas de DOM.
    environment: "node",
    include: ["tests/**/*.test.ts", "services/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "."),
    },
  },
});
