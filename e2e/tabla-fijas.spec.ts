import { expect, test } from "@playwright/test"

// Columnas fijas de fábrica (GRL-1000) en la página de muestra /tabla-fijas, con datos inventados.

test("las columnas fijas de fábrica salen y se pueden usar, también en el móvil", async ({ page }, info) => {
  const movil = info.project.name === "movil"
  await page.goto("/tabla-fijas")
  const tabla = page.locator("[data-kit='tabla']")
  const cabeceras = tabla.locator("thead th[data-columna]")
  await expect(cabeceras.nth(2)).toBeVisible()
  const ids = await cabeceras.evaluateAll((ths) => ths.map((t) => t.getAttribute("data-columna")))
  expect(ids).toEqual(movil ? ["correo", "avisos", "acciones", "estado"] : ["correo", "avisos", "acciones", "estado", "entrada"])

  // Recién abierta no hay nada que restablecer.
  await page.getByRole("button", { name: /^Columnas,/ }).click()
  await expect(page.getByRole("button", { name: "Soltar Avisos" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Restablecer columnas" })).toHaveCount(0)
  await page.keyboard.press("Escape")

  // La página no se desplaza de lado; la tabla sí, y la primera columna se queda.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0)
  const caja = tabla.locator("[data-kit='tabla-scroll']")
  await caja.evaluate((el) => el.scrollTo({ left: 176 }))
  const marcoCaja = (await caja.boundingBox())!
  expect(Math.abs((await cabeceras.first().boundingBox())!.x - marcoCaja.x)).toBeLessThanOrEqual(2)

  // Las casillas y el botón se pueden pulsar.
  const facturas = tabla.getByRole("group", { name: "Avisos de ana@ejemplo.invalid" }).getByRole("checkbox", { name: "Facturas" })
  await facturas.check()
  await expect(facturas).toBeChecked()
  await tabla.getByRole("button", { name: "Quitar avisos de ana@ejemplo.invalid" }).click()
  await expect(facturas).not.toBeChecked()
})

test("soltar una fija se recuerda y «Restablecer columnas» la devuelve", async ({ page }) => {
  await page.goto("/tabla-fijas")
  await page.getByRole("button", { name: /^Columnas,/ }).click()
  await page.getByRole("button", { name: "Soltar Avisos" }).click()
  await page.waitForTimeout(700)
  await page.reload()
  await page.getByRole("button", { name: /^Columnas,/ }).click()
  await expect(page.getByRole("button", { name: "Fijar Avisos a la izquierda" })).toBeVisible()
  await page.getByRole("button", { name: "Restablecer columnas" }).click()
  await expect(page.getByRole("button", { name: "Soltar Avisos" })).toBeVisible()
})
