import { expect, test, type Page } from "@playwright/test"

// Aviso de las filas que quedan tras buscar y filtrar, con las filas originales (página de muestra /tabla).

const tabla = (page: Page) => page.locator("[data-kit='tabla']")
const aviso = (page: Page) => page.locator("[data-filas-filtradas]")

async function abrir(page: Page) {
  await page.goto("/tabla")
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(tabla(page).locator("tbody tr[data-fila]").first()).toBeVisible()
  await expect(aviso(page)).toHaveAttribute("data-filas-filtradas", /.+/)
}

async function idsAvisados(page: Page) {
  const texto = (await aviso(page).getAttribute("data-filas-filtradas")) ?? ""
  return texto === "" ? [] : texto.split(",")
}

test("al montar avisa de todas las filas, también las que aún no se pintan, con los datos originales", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "el aviso no depende del ancho")
  await abrir(page)
  const ids = await idsAvisados(page)
  expect(ids).toHaveLength(240)
  expect(ids[0]).toBe("h1")
  expect(await tabla(page).locator("tbody tr[data-fila]").count()).toBeLessThan(240)
  await expect(aviso(page)).toHaveAttribute("data-claves-fila", "codigo,entrega,estado,extras,horas,id,importe,obra,trabajador")
})

test("la búsqueda reduce las filas avisadas", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "el aviso no depende del ancho")
  await abrir(page)
  await page.getByPlaceholder("Buscar").fill("Nave Ejemplo")
  await expect.poll(async () => (await idsAvisados(page)).length).toBeLessThan(240)
  const ids = await idsAvisados(page)
  expect(ids.length).toBeGreaterThan(0)
  const obras = await tabla(page).locator("tbody tr[data-fila] td:nth-child(3)").evaluateAll((xs) => xs.map((x) => x.textContent?.trim() ?? ""))
  expect(new Set(obras)).toEqual(new Set(["Nave Ejemplo"]))
  const total = (await tabla(page).locator("tfoot td").first().textContent()) ?? ""
  expect(ids.length).toBe(Number(total.replace(/\D/g, "")))
})

test("el filtro de columna reduce las filas avisadas", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "el aviso no depende del ancho")
  await abrir(page)
  await page.getByRole("button", { name: "Filtrar Obra", exact: true }).click()
  await page.getByRole("checkbox", { name: "Almacén Prueba", exact: true }).check()
  await page.keyboard.press("Escape")
  await expect.poll(async () => (await idsAvisados(page)).length).toBeLessThan(240)
  const ids = await idsAvisados(page)
  expect(ids.length).toBeGreaterThan(0)
  const total = await tabla(page).locator("tfoot").textContent()
  expect(total).toContain(`Total (${ids.length})`)
})

test("la búsqueda y el filtro de columna se combinan", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "el aviso no depende del ancho")
  await abrir(page)
  await page.getByRole("button", { name: "Filtrar Estado", exact: true }).click()
  await page.getByRole("checkbox", { name: "Validada", exact: true }).check()
  await page.keyboard.press("Escape")
  await expect.poll(async () => (await idsAvisados(page)).length).toBeLessThan(240)
  const soloFiltro = await idsAvisados(page)
  await page.getByPlaceholder("Buscar").fill("Nave Ejemplo")
  await expect.poll(async () => (await idsAvisados(page)).length).toBeLessThan(soloFiltro.length)
  const ids = await idsAvisados(page)
  expect(ids.length).toBeGreaterThan(0)
  expect(ids.every((id) => soloFiltro.includes(id))).toBe(true)
})

test("quitar filtros vuelve a avisar de todas las filas", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "el aviso no depende del ancho")
  await abrir(page)
  await page.getByPlaceholder("Buscar").fill("Nave Ejemplo")
  await page.getByRole("button", { name: "Filtrar Estado", exact: true }).click()
  await page.getByRole("checkbox", { name: "Validada", exact: true }).check()
  await page.keyboard.press("Escape")
  await expect.poll(async () => (await idsAvisados(page)).length).toBeLessThan(240)
  await page.getByRole("button", { name: "Quitar filtros" }).click()
  await expect.poll(async () => (await idsAvisados(page)).length).toBe(240)
})

test("si no queda ninguna fila, avisa con una lista vacía", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "el aviso no depende del ancho")
  await abrir(page)
  await page.getByPlaceholder("Buscar").fill("zzzznohaynada")
  await expect(page.getByText("No hay hojillas con esos filtros")).toBeVisible()
  await expect(aviso(page)).toHaveAttribute("data-filas-filtradas", "")
  expect(await idsAvisados(page)).toEqual([])
})

test("no repite el aviso si las filas no cambian", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "el aviso no depende del ancho")
  await abrir(page)
  const veces = Number(await aviso(page).getAttribute("data-avisos-filas"))
  expect(veces).toBeGreaterThan(0)
  await page.waitForTimeout(400)
  expect(Number(await aviso(page).getAttribute("data-avisos-filas"))).toBe(veces)
})

test("sin el callback, la tabla filtra y exporta igual", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "la exportación no depende del ancho")
  await page.goto("/tabla-fijas")
  await expect(page.locator("[data-kit='tabla'] tbody tr[data-fila]").first()).toBeVisible()
  await expect(page.locator("[data-filas-filtradas]")).toHaveCount(0)
  await page.getByPlaceholder("Buscar").fill("ana")
  await expect(page.locator("[data-kit='tabla'] tbody tr[data-fila]")).toHaveCount(1)
  await page.getByRole("button", { name: "Exportar", exact: true }).click()
  const descarga = page.waitForEvent("download")
  await page.getByRole("button", { name: "Exportar CSV", exact: true }).click()
  expect((await descarga).suggestedFilename()).toMatch(/\.csv$/)
})

test("con filas hijas, el aviso solo trae las filas padre", async ({ page }, info) => {
  test.skip(info.project.name === "movil", "el aviso no depende del ancho")
  await page.goto("/tabla-pedidos")
  await expect(page.locator("[data-kit='tabla'] tbody tr[data-fila]").first()).toBeVisible()
  await expect(aviso(page)).toHaveAttribute("data-filas-filtradas", /p1/)
  const ids = await idsAvisados(page)
  expect(ids).toHaveLength(60)
  expect(ids.every((id) => /^p\d+$/.test(id))).toBe(true)
  await page.getByRole("button", { name: "Ver líneas de PED-0042" }).click()
  await expect(page.locator("tr[data-hija]").first()).toBeVisible()
  expect(await idsAvisados(page)).toEqual(ids)
})
