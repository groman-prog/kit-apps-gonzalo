import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

// Parte de arriba común (GRL-1217) en la página de muestra /cabecera, con datos inventados.

test("pestañas, línea del medio y «Ver» funcionan y nada se sale", async ({ page }, info) => {
  const movil = info.project.name === "movil"
  await page.goto("/cabecera")
  const cabecera = page.locator("[data-kit='cabecera-pantalla']")
  const confirmados = page.getByRole("tab", { name: "Pedidos confirmados" })
  await expect(confirmados).toHaveAttribute("aria-selected", "true")
  await expect(page.getByRole("tab", { name: /^Inbox de borradores\s*, 3 pendientes de revisar$/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)

  // El botón principal es el último de la derecha.
  const principal = page.getByRole("button", { name: "Nuevo pedido…" })
  const mas = page.getByRole("button", { name: "Más acciones" })
  expect((await principal.boundingBox())!.x).toBeGreaterThan((await mas.boundingBox())!.x)
  if (movil) for (const b of [principal, mas, confirmados]) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)

  // Los contadores filtran y se quitan al pulsar otra vez.
  const listo = cabecera.getByRole("button", { name: /Listo para cargar/ })
  await listo.click()
  await expect(listo).toHaveAttribute("aria-pressed", "true")
  await listo.click()
  await expect(listo).toHaveAttribute("aria-pressed", "false")

  // «Ver» suma los anulados.
  await page.getByRole("button", { name: "Ver", exact: true }).click()
  await page.getByRole("checkbox", { name: "También los anulados" }).click()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("button", { name: /^Ver\s*1$/ })).toBeFocused()

  // Con el teclado se pasa de pestaña; en la otra no hay línea del medio ni botón principal.
  await confirmados.focus()
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByRole("tab", { name: /Inbox de borradores/ })).toBeFocused()
  await expect(page.locator("[data-kit='cabecera-medio']")).toHaveCount(0)
  await expect(principal).toHaveCount(0)
  await page.getByLabel("Ver").selectOption("todos")
  await expect(page.locator("tr[data-fila]")).toHaveCount(9)
})

test("«Más acciones» e información se abren, hacen lo suyo y no tienen fallos graves", async ({ page }) => {
  await page.goto("/cabecera")
  await page.getByRole("button", { name: "Información" }).click()
  await expect(page.getByRole("dialog", { name: "Qué significa cada cosa" })).toContainText("El color del círculo")
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Más acciones" }).click()
  const grave = (await new AxeBuilder({ page }).include("[data-kit='cabecera-pantalla']").include("[data-kit='desplegable']").analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")
  expect(grave).toEqual([])
  await page.getByRole("button", { name: "Notas para el agente" }).click()
  await expect(page.getByRole("status")).toHaveText("Notas para el agente")
  await expect(page.getByRole("dialog")).toHaveCount(0)
})
