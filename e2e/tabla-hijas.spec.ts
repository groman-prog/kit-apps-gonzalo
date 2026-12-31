import { expect, test } from "@playwright/test"

// Filas que se despliegan (GRL-1054): pedidos con sus líneas en la página de muestra /tabla-pedidos.
test.describe("tabla con filas hijas", () => {
  test("en el ordenador, las líneas se despliegan debajo y se editan ahí mismo", async ({ page }, info) => {
    test.skip(info.project.name === "movil", "en el móvil van en un panel")
    await page.goto("/tabla-pedidos")
    const chevron = page.getByRole("button", { name: "Ver líneas de PED-0042" })
    await expect(chevron).toHaveAttribute("aria-expanded", "false")
    await expect(page.locator("tr[data-hija]")).toHaveCount(0)
    await chevron.click()
    const lineas = page.locator("tr[data-de='p3']")
    await expect(lineas).toHaveCount(3)
    await expect(page.getByRole("button", { name: "Ocultar líneas de PED-0042" })).toHaveAttribute("aria-expanded", "true")
    // El padre suma sus hijas (TA10): cambiar las cajas de una línea cambia el pedido y el total.
    const padre = page.locator("tr[data-fila='p3']")
    await expect(padre).toContainText("141")
    await lineas.first().getByRole("spinbutton").fill("44")
    await expect(padre).toContainText("151")
    // Un pedido sin líneas no lleva chevron.
    await expect(page.getByRole("button", { name: "Ver líneas de PED-0046" })).toHaveCount(0)
    // Teclado (TA19): izquierda cierra, derecha abre.
    await padre.focus()
    await page.keyboard.press("ArrowLeft")
    await expect(lineas).toHaveCount(0)
    await page.keyboard.press("ArrowRight")
    await expect(lineas).toHaveCount(3)
  })

  test("la línea abierta queda resaltada entera, también sin el puntero encima", async ({ page }, info) => {
    test.skip(info.project.name === "movil", "en el móvil el detalle tapa la tabla")
    await page.goto("/tabla-pedidos")
    await page.getByRole("button", { name: "Ver líneas de PED-0042" }).click()
    const lineas = page.locator("tr[data-de='p3']")
    const fondo = (i: number) => lineas.nth(i).evaluate((f) => getComputedStyle(f).backgroundColor)
    await expect(lineas.first()).toHaveAttribute("aria-selected", "false")
    const normal = await fondo(0)
    await lineas.first().locator("td").first().click()
    await page.mouse.move(0, 0)
    await expect(lineas.first()).toHaveAttribute("aria-selected", "true")
    await expect(lineas.nth(1)).toHaveAttribute("aria-selected", "false")
    expect(await fondo(0)).not.toBe(normal)
    // La primera celda, que va fija, lleva el mismo fondo que su fila (TA17).
    expect(await lineas.first().locator("td").first().evaluate((c) => getComputedStyle(c).backgroundColor)).toBe(await fondo(0))
    await lineas.nth(1).locator("td").first().click()
    await expect(lineas.first()).toHaveAttribute("aria-selected", "false")
    await expect(lineas.nth(1)).toHaveAttribute("aria-selected", "true")
    // Al plegar el pedido, la línea no se ve: se resalta su pedido.
    const padre = page.locator("tr[data-fila='p3']")
    await expect(padre).toHaveAttribute("aria-selected", "false")
    await page.getByRole("button", { name: "Ocultar líneas de PED-0042" }).click()
    await expect(padre).toHaveAttribute("aria-selected", "true")
  })

  test("en el móvil, las líneas se abren en un panel a pantalla completa", async ({ page }, info) => {
    test.skip(info.project.name !== "movil", "solo en el móvil")
    await page.goto("/tabla-pedidos")
    await page.getByRole("button", { name: "Ver líneas de PED-0042" }).click()
    const panel = page.getByRole("dialog", { name: "Líneas de PED-0042" })
    await expect(panel).toBeVisible()
    await expect(panel.locator("[data-hija]")).toHaveCount(3)
    await expect(page.locator("tr[data-hija]")).toHaveCount(0)
    await expect(panel.getByRole("button", { name: "Volver" })).toBeFocused()
    await panel.getByLabel("OK de calidad de Granel").selectOption("OK")
    await page.keyboard.press("Escape")
    await expect(panel).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Ver líneas de PED-0042" })).toBeFocused()
  })
})
