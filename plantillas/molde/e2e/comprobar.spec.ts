// Guion de comprobación (GRL-929; molde, GRL-931): recorre las pantallas clave. Se ejecuta con `npm run comprobar`.
// Las pantallas de dentro se recorren con la sesión de mentira del kit: sin cuenta de prueba y sin tocar la base
// de verdad (todo lo de Supabase lo contesta el kit con datos vacíos o inventados). Solo navega y lee.
// Mantenlo corto: solo pantallas clave. Al añadir una pantalla a la app, añádela a `deDentro`.
// Nunca pongas claves ni datos reales.
import { expect, test, type Page } from "@playwright/test";
import { entrarConSesionDeMentira, USUARIO_DE_MENTIRA } from "kit-apps-gonzalo/e2e";

import { APP } from "../src/lib/app";

function vigilarConsola(page: Page) {
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  page.on("pageerror", (e) => errores.push(e.message));
  return errores;
}

// 1) Pantallas públicas (sin sesión).
test("carga /login", async ({ page }) => {
  const errores = vigilarConsola(page);
  await page.goto("/login");
  await expect(page.getByRole("heading", { level: 1, name: "Iniciar sesión" })).toBeVisible();
  expect(errores, "errores en consola").toEqual([]);
});

test("sin sesión, una pantalla de dentro lleva a /login", async ({ page }) => {
  await page.goto("/reportes");
  await expect(page).toHaveURL(/\/login/);
});

// 2) Pantallas de dentro, como Administración, con la sesión de mentira.
//    No entra Usuarios (lee la lista desde el servidor). Las funciones de servidor se cortan: nada sale de la prueba.
const ADMINISTRACION = {
  ...USUARIO_DE_MENTIRA,
  invited_at: "2026-01-01T00:00:00Z",
  user_metadata: { alta_completada: true },
  app_metadata: { papel: "administracion" },
};

const deDentro: { ruta: string; titulo: string | RegExp }[] = [
  { ruta: "/", titulo: APP.nombre },
  { ruta: "/reportes", titulo: "Reportes" },
];

test.describe("pantallas de dentro con sesión de mentira", () => {
  for (const { ruta, titulo } of deDentro) {
    test(`carga ${ruta} como Administración`, async ({ page }) => {
      const errores = vigilarConsola(page);
      await page.route("**/_serverFn/**", (r) => r.abort());
      const { registro } = await entrarConSesionDeMentira(page, { usuario: ADMINISTRACION });
      await page.goto(ruta);
      await expect(page).not.toHaveURL(/\/(login|activar)/);
      await expect(page.getByRole("heading", { level: 1, name: titulo }).first()).toBeVisible();
      expect(errores, "errores en consola").toEqual([]);
      // Al entrar, la app apunta el último acceso (registrar_entrada); nada más debe escribirse solo por mirar.
      const escrituras = registro.filter(
        (r) => !(r.tipo === "rpc" && r.nombre === "registrar_entrada"),
      );
      expect(escrituras, "lo que la app ha intentado escribir").toEqual([]);
    });
  }
});

// 3) Página de error.
test("ruta inexistente muestra la página de no encontrada", async ({ page }) => {
  await page.goto("/ruta-que-no-existe");
  await expect(page.getByRole("heading", { name: /no encontrada|404/i }).first()).toBeVisible();
});
