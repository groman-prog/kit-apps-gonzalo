import { expect, test } from "@playwright/test"

// La tabla avisa a la app de las filas que quedan tras la búsqueda y los filtros (issue 597 de Core Arrebola), en la página
// de muestra /tabla-pedidos, que las guarda en su estado y pasa columnas nuevas en cada pintado.
test("avisa de las filas vistas al montar, al buscar, al ordenar y al quitar la búsqueda, sin entrar en bucle", async ({ page }) => {
  const errores: string[] = []
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errores.push(m.text()))
  page.on("pageerror", (e) => errores.push(e.message))
  await page.goto("/tabla-pedidos")
  const caja = page.locator("[data-filas-vistas]")
  const vistas = async () => ((await caja.getAttribute("data-filas-vistas")) ?? "").split(" ").filter(Boolean)
  await expect.poll(async () => (await vistas()).length).toBeGreaterThan(1)
  const todas = await vistas()

  const buscar = page.getByRole("searchbox").or(page.getByPlaceholder("Buscar")).first()
  await buscar.fill("PED-0042")
  await expect.poll(vistas).toEqual(["PED-0042"])
  await buscar.fill("no existe")
  await expect.poll(vistas).toEqual([])
  await buscar.fill("")
  await expect.poll(vistas).toEqual(todas)

  const ordenar = page.getByRole("button", { name: /^Ordenar por Pedido/ })
  await ordenar.click()
  await expect.poll(vistas).toEqual([...todas].sort())
  await ordenar.click()
  await expect.poll(vistas).toEqual([...todas].sort().reverse())
  expect(errores).toEqual([])
})
