import { expect, test } from "@playwright/test"

// «Comentar la propuesta» de un agente de IA (GRL-1012) en la página de muestra /componentes, con datos inventados.

test("se escribe, se guarda y se enseña junto al botón; se puede cambiar y quitar", async ({ page }) => {
  await page.goto("/componentes")
  await page.getByRole("button", { name: "Comentar la propuesta" }).click()
  const dialogo = page.getByRole("dialog", { name: "Comentar la propuesta de la IA" })
  const campo = dialogo.getByRole("textbox", { name: "Comentario" })
  await expect(campo).toBeFocused()
  await expect(campo).toHaveAccessibleDescription(/Sin nombres de personas/)
  await expect(dialogo.getByRole("button", { name: "Guardar comentario" })).toBeDisabled()
  await campo.fill("  La cantidad venía en cajas, no en kilos.  ")
  await dialogo.getByRole("button", { name: "Guardar comentario" }).click()
  await expect(dialogo).toHaveCount(0)
  await expect(page.getByText("Comentario: La cantidad venía en cajas, no en kilos.")).toBeVisible()

  await page.getByRole("button", { name: "Cambiar el comentario" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Quitar comentario" }).click()
  await expect(page.getByRole("button", { name: "Comentar la propuesta" })).toBeVisible()
  await expect(page.getByText(/^Comentario:/)).toHaveCount(0)
})

test("al cancelar con cambios avisa antes de perderlos (FO8); el máximo se dice bajo el campo", async ({ page }) => {
  await page.goto("/componentes")
  await page.getByRole("button", { name: "Comentar la propuesta" }).click()
  const campo = page.getByRole("dialog").getByRole("textbox", { name: "Comentario" })
  await campo.fill("x".repeat(2001))
  await expect(page.getByText("Escribe como mucho 2000 caracteres (llevas 2001).")).toBeVisible()
  await expect(page.getByRole("button", { name: "Guardar comentario" })).toBeDisabled()
  await page.getByRole("button", { name: "Cancelar" }).click()
  await expect(page.getByRole("alertdialog", { name: "Tienes cambios sin guardar" })).toBeVisible()
  await page.getByRole("button", { name: "Seguir editando" }).click()
  await expect(campo).toHaveValue("x".repeat(2001))
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Salir sin guardar" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(page.getByText(/^Comentario:/)).toHaveCount(0)
})

test("al corregir la propuesta se abre solo y pregunta qué estaba mal; se cierra sin escribir (GRL-1089)", async ({ page }) => {
  await page.goto("/componentes")
  await page.getByRole("button", { name: "Corregir la propuesta" }).click()
  const dialogo = page.getByRole("dialog", { name: "¿Qué estaba mal en la propuesta?" })
  await expect(dialogo).toBeVisible()
  await expect(dialogo.getByRole("textbox", { name: "Comentario" })).toBeFocused()
  await dialogo.getByRole("button", { name: "Ahora no" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(page.getByText(/^Comentario:/)).toHaveCount(0)

  // Al volver a corregir se pregunta otra vez; con comentario guardado, ya no.
  await page.getByRole("button", { name: "Volver a la propuesta" }).click()
  await page.getByRole("button", { name: "Corregir la propuesta" }).click()
  await dialogo.getByRole("textbox", { name: "Comentario" }).fill("La fecha era la de carga.")
  await dialogo.getByRole("button", { name: "Guardar comentario" }).click()
  await expect(page.getByText("Comentario: La fecha era la de carga.")).toBeVisible()
  await page.getByRole("button", { name: "Volver a la propuesta" }).click()
  await page.getByRole("button", { name: "Corregir la propuesta" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
})
