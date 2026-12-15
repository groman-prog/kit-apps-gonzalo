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
  await page.getByRole("button", { name: "Exportar", exact: true }).click()
  const descarga = page.waitForEvent("download")
  await page.getByRole("button", { name: "Exportar a Excel", exact: true }).click()
  expect((await descarga).suggestedFilename()).toMatch(/^Hojillas \d{4}-\d{2}-\d{2}\.xlsx$/)
})

// GRL-988: «Exportar CSV» baja exactamente la vista: columnas visibles en su orden, filtros, orden y grupos.
test("exporta a CSV la vista actual: esas columnas, esas filas y ese orden", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "la exportación no depende del ancho")
  await abrir(page)
  await page.getByRole("button", { name: /^Columnas,/ }).click()
  await page.locator('[data-menu-columna="trabajador"] input[type="checkbox"]').uncheck()
  await page.locator('[data-menu-columna="extras"] input[type="checkbox"]').uncheck()
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Filtrar Obra", exact: true }).click()
  await page.getByRole("checkbox", { name: "Nave Ejemplo", exact: true }).check()
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: /^Ordenar por Horas/ }).click()
  await page.getByRole("button", { name: /^Ordenar por Horas/ }).click()

  const cabeceras = await tabla(page).locator("thead th[data-columna] span.truncate").evaluateAll((xs) => xs.map((x) => x.textContent?.trim() ?? ""))
  const codigos = await cuerpo(page).locator("td:first-child").evaluateAll((xs) => xs.map((x) => x.textContent?.trim() ?? ""))
  expect(codigos.length).toBeGreaterThan(0)

  await page.getByRole("button", { name: "Exportar", exact: true }).click()
  await expect(page.locator("[data-menu-exportar]")).toBeVisible()
  await page.screenshot({ path: test.info().outputPath("menu-exportar.png") })
  const descarga = page.waitForEvent("download")
  await page.getByRole("button", { name: "Exportar CSV", exact: true }).click()
  const archivo = await descarga
  expect(archivo.suggestedFilename()).toMatch(/^Hojillas \d{4}-\d{2}-\d{2}\.csv$/)
  const bytes = await (await import("node:fs/promises")).readFile((await archivo.path())!)
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]) // UTF-8 con BOM
  const lineas = bytes.toString("utf8").slice(1).split("\r\n").filter(Boolean)
  const titulos = lineas[0]!.split(";")
  expect(titulos).toEqual(cabeceras.filter((t) => t !== ""))
  expect(titulos).not.toContain("Trabajador")
  expect(titulos).not.toContain("Extras")
  expect(lineas.slice(1).map((l) => l.split(";")[0])).toEqual(codigos)
  const iObra = titulos.indexOf("Obra")
  expect(new Set(lineas.slice(1).map((l) => l.split(";")[iObra]))).toEqual(new Set(["Nave Ejemplo"]))
  const iHoras = titulos.indexOf("Horas")
  const horas = lineas.slice(1).map((l) => Number((l.split(";")[iHoras] ?? "").replace(",", ".")))
  expect(horas).toEqual([...horas].sort((a, b) => b - a))
})

test("los negativos salen en rojo con icono, en las celdas y en el total (GRL-1053)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrir(page)
  const col = await tabla(page).locator("thead th").evaluateAll((ths) => ths.findIndex((th) => th.textContent?.trim() === "Desvío"))
  expect(col).toBeGreaterThan(-1)
  const celdas = cuerpo(page).locator(`td:nth-child(${col + 1})`)
  const negativa = celdas.filter({ hasText: "−" }).first()
  await expect(negativa.locator("[data-negativo] svg")).toBeVisible()
  const positiva = celdas.filter({ hasNotText: "−" }).first()
  await expect(positiva.locator("[data-negativo]")).toHaveCount(0)
  const rojo = await negativa.locator("[data-negativo]").evaluate((el) => getComputedStyle(el).color)
  const normal = await positiva.evaluate((el) => getComputedStyle(el).color)
  expect(rojo).not.toBe(normal)
  const total = tabla(page).locator(`tfoot td:nth-child(${col + 1})`)
  const textoTotal = (await total.textContent()) ?? ""
  await expect(total.locator("[data-negativo]")).toHaveCount(textoTotal.includes("−") ? 1 : 0)
  await expect(tabla(page).locator("tfoot")).toContainText("media")
})
