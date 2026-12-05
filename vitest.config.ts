import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    include: ["scripts/**/*.test.ts", "src/**/*.test.ts", "paquete/src/**/*.test.ts"],
    environment: "node",
  },
})
