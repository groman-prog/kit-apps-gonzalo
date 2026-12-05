import { expect, test } from "@playwright/test"

// Formulario común (GRL-837) en la página de muestra /formulario, con datos inventados.

test("comprueba al salir del campo, no mientras escribes (FO5)", async ({ page }) => {
  await page.goto("/formulario")
  const codigo = page.getByRole("textbox", { name: "Código" })
  await codigo.fill("ne")
  await expect(page.getByText("Escribe el código con este formato: NE-001")).toHaveCount(0)
  await codigo.blur()
  await expect(page.getByText("Escribe el código con este formato: NE-001")).toBeVisible()
  await expect(codigo).toHaveAttribute("aria-invalid", "true")
  await expect(codigo).toHaveAccessibleDescription(/Escribe el código con este formato: NE-001/)
  await expect(codigo).toHaveValue("NE")
})

test("al enviar con errores, el cursor va al primero; después pasa a Guardando y Guardado (FO5, FO8)", async ({ page }) => {
  await page.goto("/formulario")
  const boton = page.getByRole("button", { name: "Crear obra" })
  await expect(boton).toBeDisabled()

  await page.getByRole("textbox", { name: "Nombre" }).fill("Nave Ejemplo")
  await boton.click()
  await expect(page.getByRole("textbox", { name: "Código" })).toBeFocused()
  await expect(page.getByText("Escribe la fecha de inicio")).toBeVisible()

  await page.getByRole("textbox", { name: "Código" }).fill("NE-001")
  await page.getByLabel("Fecha de inicio").fill("2026-12-05")
  await page.getByRole("textbox", { name: "Presupuesto (opcional)" }).fill("1234,5")
  await expect(page.getByText("Se guardará como 1.234,50")).toBeVisible()
  await page.getByRole("button", { name: "Crear obra" }).click()
  await expect(page.getByRole("button", { name: "Guardando…" })).toBeVisible()
  await expect(page.locator("[data-kit='boton-guardar']")).toHaveText(/Guardado/)
})

test("las medidas comunes: 32 px en escritorio y 44 px en el móvil (FO7)", async ({ page }, info) => {
  await page.goto("/formulario")
  const caja = await page.getByRole("textbox", { name: "Nombre" }).boundingBox()
  expect(Math.round(caja?.height ?? 0)).toBe(info.project.name === "movil" ? 44 : 32)
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(ancho).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0)
})

test("si te vas con cambios: «Tienes cambios sin guardar» (FO8)", async ({ page }) => {
  await page.goto("/formulario")
  await page.getByRole("textbox", { name: "Nombre" }).fill("Bloque Norte")
  await page.getByRole("button", { name: "Volver" }).click()
  const aviso = page.getByRole("alertdialog", { name: "Tienes cambios sin guardar" })
  await expect(aviso).toBeVisible()
  await expect(aviso.getByRole("button", { name: "Seguir editando" })).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(aviso).toHaveCount(0)
  await expect(page.getByRole("textbox", { name: "Nombre" })).toHaveValue("Bloque Norte")

  await page.getByRole("button", { name: "Volver" }).click()
  await page.getByRole("button", { name: "Salir sin guardar" }).click()
  await expect(page).toHaveURL(/\/tabla$/)
})
