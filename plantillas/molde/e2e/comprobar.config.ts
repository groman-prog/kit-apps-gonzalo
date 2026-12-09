// Configuración del guion de comprobación (`npm run comprobar`, GRL-929; molde, GRL-931): arranca el servidor de desarrollo
// y recorre e2e/comprobar.spec.ts. Solo lectura: no publica ni escribe datos.
import { defineConfig, devices } from "@playwright/test";

const PUERTO = 8140;

export default defineConfig({
  testDir: ".",
  testMatch: "comprobar.spec.ts",
  retries: 0,
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${PUERTO}` },
  webServer: {
    command: `bun run dev -- --host 127.0.0.1 --port ${PUERTO} --strictPort`,
    url: `http://127.0.0.1:${PUERTO}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
  projects: [
    {
      name: "escritorio",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    { name: "movil", use: { ...devices["Pixel 7"] } },
  ],
});
