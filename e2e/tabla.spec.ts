import { expect, test, type Page } from "@playwright/test"

// Tabla común (GRL-837) en la página de muestra /tabla, con datos inventados.

const tabla = (page: Page) => page.locator("[data-kit='tabla']")
const cuerpo = (page: Page) => tabla(page).locator("tbody tr[data-fila]")

async function abrir(page: Page) {
  await page.goto("/tabla")
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(cuerpo(page).first()).toBeVisible()
}

test("la cabecera de la pantalla, la de la tabla y los totales no se van al desplazar", async ({ page }) => {
  await abrir(page)
  const scroll = tabla(page).locator("[data-kit='tabla-scroll']")
  await scroll.evaluate((el) => el.scrollTo({ top: 2000 }))
  await page.waitForTimeout(100)

  const cajaScroll = await scroll.boundingBox()
  const cabecera = await tabla(page).locator("thead th").first().boundingBox()
  const pie = await tabla(page).locator("tfoot td, tfoot th").first().boundingBox()
  expect(Math.abs((cabecera?.y ?? 0) - (cajaScroll?.y ?? 0))).toBeLessThanOrEqual(2)
  expect(Math.abs((pie?.y ?? 0) + (pie?.height ?? 0) - ((cajaScroll?.y ?? 0) + (cajaScroll?.height ?? 0)))).toBeLessThanOrEqual(2)
  await expect(page.getByRole("heading", { name: "Hojillas de noviembre", level: 1 })).toBeInViewport()

  const ancho = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(ancho).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0)
})

test("lo que añade la app a la barra cabe, también en el móvil", async ({ page }) => {
  await abrir(page)
  const acciones = await tabla(page).locator("[data-kit='tabla-acciones']").boundingBox()
  const ancho = page.viewportSize()?.width ?? 0
  expect((acciones?.x ?? 0) + (acciones?.width ?? 0)).toBeLessThanOrEqual(ancho)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho)
})

test("las filas miden 32 px, también en el móvil", async ({ page }) => {
  await abrir(page)
  const caja = await cuerpo(page).first().boundingBox()
  expect(Math.round(caja?.height ?? 0)).toBe(32)
})

test("ordena por varias columnas, filtra, agrupa y lo recuerda al volver", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "en el móvil se prueba que cabe y no se va la cabecera")
  await abrir(page)

  await page.getByRole("button", { name: /^Ordenar por Estado/ }).click()
  await page.getByRole("button", { name: /^Ordenar por Horas/ }).click({ modifiers: ["Shift"] })
  await expect(page.getByRole("button", { name: "Ordenar (2)", exact: true })).toBeVisible()

  await page.getByRole("button", { name: "Filtrar Obra", exact: true }).click()
  await page.getByRole("checkbox", { name: "Nave Ejemplo", exact: true }).check()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("button", { name: "Quitar filtros" })).toBeVisible()

  await page.getByRole("button", { name: "Agrupar", exact: true }).click()
  await page.getByRole("radio", { name: "Estado" }).check()
  await page.keyboard.press("Escape")
  await expect(tabla(page).locator("tbody tr[data-grupo]")).toHaveCount(3)

  await page.waitForTimeout(700)
  await page.reload()
  await expect(tabla(page).locator("tbody tr[data-grupo]")).toHaveCount(3)
  await expect(page.getByRole("button", { name: "Quitar filtros" })).toBeVisible()

  await page.getByRole("button", { name: "Restablecer vista" }).click()
  await expect(tabla(page).locator("tbody tr[data-grupo]")).toHaveCount(0)
})

test("exporta a Excel lo que se ve", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "la exportación no depende del ancho")
  await abrir(page)
  const descarga = page.waitForEvent("download")
  await page.getByRole("button", { name: "Exportar a Excel", exact: true }).click()
  expect((await descarga).suggestedFilename()).toMatch(/^Hojillas \d{4}-\d{2}-\d{2}\.xlsx$/)
})
