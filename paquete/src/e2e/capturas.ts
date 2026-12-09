/**
 * Capturas de una pantalla a 390 (móvil) y 1440 (ordenador) de ancho, como pide la Base (GRL-929).
 * Si la pantalla hace scroll dentro de un contenedor, usa un alto mayor para que no salga cortada.
 */
import type { Page } from "@playwright/test"

export const ANCHOS_DE_CAPTURA = [390, 1440] as const

export type OpcionesCaptura = {
  /** Carpeta donde se guardan. Por defecto, capturas/. */
  carpeta?: string
  /** Anchos. Por defecto, 390 y 1440. */
  anchos?: readonly number[]
  /** Alto de la ventana. Por defecto, 900 (móvil 844). */
  alto?: number
  /** Espera antes de cada foto: por ejemplo, que se vea un texto. */
  antes?: (page: Page) => Promise<void>
}

/** Hace las fotos y devuelve las rutas: <carpeta>/<nombre>-390.png y <carpeta>/<nombre>-1440.png. */
export async function capturar(page: Page, nombre: string, opciones: OpcionesCaptura = {}): Promise<string[]> {
  const carpeta = (opciones.carpeta ?? "capturas").replace(/\/$/, "")
  const rutas: string[] = []
  for (const ancho of opciones.anchos ?? ANCHOS_DE_CAPTURA) {
    await page.setViewportSize({ width: ancho, height: opciones.alto ?? (ancho < 600 ? 844 : 900) })
    if (opciones.antes) await opciones.antes(page)
    const ruta = `${carpeta}/${nombre}-${ancho}.png`
    await page.screenshot({ path: ruta, fullPage: true })
    rutas.push(ruta)
  }
  return rutas
}
