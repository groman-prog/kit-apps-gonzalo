import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  AvisoVersionNueva,
  INACTIVIDAD_PARA_RECARGAR_MS,
  TEXTOS_VERSION,
  VENTANA_RECARGA_MS,
  esTrozoQueNoCarga,
  hayVersionNueva,
  huellaVersion,
  puedeRecargarSola,
  recargarSiTrozoQueNoCarga,
  hayTrabajoAMediasEnPantalla,
  tocaComprobar,
  tocaRecargarPorInactividad,
} from "./index"

const html = (entrada: string, estilos = "styles-aaa111.css", extra = "") =>
  `<!DOCTYPE html><html lang="es"${extra}><head><link rel="stylesheet" href="/assets/${estilos}"/>` +
  `<link rel="modulepreload" href="/assets/${entrada}"/></head><body><div id="app"></div>` +
  `<script type="module">import("/assets/${entrada}")</script></body></html>`

describe("versión nueva: la huella (GRL-1003)", () => {
  it("son los archivos de la app, ordenados y sin repetir", () => {
    expect(huellaVersion(html("index-abc123.js"))).toBe("|/assets/index-abc123.js|/assets/styles-aaa111.css")
  })

  it("la misma versión da la misma huella; otra versión, otra", () => {
    expect(huellaVersion(html("index-abc123.js"))).toBe(huellaVersion(html("index-abc123.js")))
    expect(huellaVersion(html("index-abc123.js"))).not.toBe(huellaVersion(html("index-def456.js")))
    expect(huellaVersion(html("index-abc123.js"))).not.toBe(huellaVersion(html("index-abc123.js", "styles-bbb222.css")))
  })

  it("cuenta el commit si el HTML lo trae", () => {
    const a = huellaVersion(html("index-abc123.js", undefined, ' data-commit-sha="1111111"'))
    const b = huellaVersion(html("index-abc123.js", undefined, ' data-commit-sha="2222222"'))
    expect(a?.startsWith("1111111|")).toBe(true)
    expect(a).not.toBe(b)
    expect(huellaVersion('<html data-commit-sha="1111111"><body></body></html>')).toBe("1111111")
  })

  it("sin archivos con huella ni commit (servidor de desarrollo), no hay huella", () => {
    expect(huellaVersion('<html><script type="module" src="/src/main.tsx"></script></html>')).toBeNull()
    expect(huellaVersion("")).toBeNull()
  })

  it("no confunde otras direcciones con archivos de la app", () => {
    expect(huellaVersion('<a href="/assets-guia">x</a><img src="/assets/logo.png">')).toBeNull()
  })
})

describe("versión nueva: cuándo avisar y cuándo mirar", () => {
  it("avisa solo con las dos huellas conocidas y distintas", () => {
    expect(hayVersionNueva("a", "b")).toBe(true)
    expect(hayVersionNueva("a", "a")).toBe(false)
    expect(hayVersionNueva(null, "b")).toBe(false)
    expect(hayVersionNueva("a", null)).toBe(false)
  })

  it("al volver a la pestaña, mira si hace al menos un minuto de la última vez", () => {
    expect(tocaComprobar(null, 1000)).toBe(true)
    expect(tocaComprobar(0, 59_999)).toBe(false)
    expect(tocaComprobar(0, 60_000)).toBe(true)
  })
})

describe("versión nueva: el trozo que no carga", () => {
  it("reconoce los mensajes de los navegadores", () => {
    expect(esTrozoQueNoCarga(new TypeError("Failed to fetch dynamically imported module: https://x/assets/a-1.js"))).toBe(true)
    expect(esTrozoQueNoCarga(new TypeError("error loading dynamically imported module"))).toBe(true)
    expect(esTrozoQueNoCarga(new TypeError("Importing a module script failed."))).toBe(true)
    expect(esTrozoQueNoCarga({ message: "Unable to preload CSS for /assets/a.css" })).toBe(true)
    expect(esTrozoQueNoCarga(new Error("x is undefined"))).toBe(false)
    expect(esTrozoQueNoCarga(undefined)).toBe(false)
  })

  it("recarga sola una vez y no vuelve a hacerlo hasta pasada la ventana", () => {
    expect(puedeRecargarSola(null, 10)).toBe(true)
    expect(puedeRecargarSola(0, VENTANA_RECARGA_MS - 1)).toBe(false)
    expect(puedeRecargarSola(0, VENTANA_RECARGA_MS)).toBe(true)
    expect(puedeRecargarSola(Number.NaN, 10)).toBe(true)
  })

  it("con un trozo que no carga recarga una vez; la segunda, deja ver el error", () => {
    const guardado = new Map<string, string>()
    const reload = vi.fn()
    const w = {
      addEventListener: vi.fn(),
      location: { reload },
      sessionStorage: { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v) },
    }
    const fallo = new TypeError("Failed to fetch dynamically imported module")
    expect(recargarSiTrozoQueNoCarga(new Error("otra cosa"), () => w)).toBe(false)
    expect(recargarSiTrozoQueNoCarga(fallo, () => w)).toBe(true)
    expect(recargarSiTrozoQueNoCarga(fallo, () => w)).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it("sin almacenamiento no recarga, para no entrar en bucle", () => {
    const reload = vi.fn()
    const w = {
      addEventListener: vi.fn(),
      location: { reload },
      sessionStorage: {
        getItem: () => {
          throw new Error("bloqueado")
        },
        setItem: () => undefined,
      },
    }
    expect(recargarSiTrozoQueNoCarga(new TypeError("Importing a module script failed."), () => w)).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })
})

describe("versión nueva: el aviso", () => {
  it("sin versión nueva no pinta nada", () => {
    expect(renderToStaticMarkup(createElement(AvisoVersionNueva))).toBe("")
  })

  it("pinta el texto y el botón «Recargar», como estado que se anuncia", () => {
    const pintado = renderToStaticMarkup(createElement(AvisoVersionNueva, { forzar: true }))
    expect(pintado).toContain('data-kit="version-nueva"')
    expect(pintado).toContain('role="status"')
    expect(pintado).toContain(TEXTOS_VERSION.aviso)
    expect(pintado).toContain(`>${TEXTOS_VERSION.recargar}</button>`)
  })
})

describe("versión nueva: recarga sola por inactividad (60 minutos)", () => {
  const base = { hayNueva: true, ultimaActividad: 0, hayTrabajoAMedias: false }
  it("solo con versión nueva, 60 minutos sin tocar la app y nada a medias", () => {
    expect(INACTIVIDAD_PARA_RECARGAR_MS).toBe(60 * 60 * 1000)
    expect(tocaRecargarPorInactividad({ ...base, ahora: INACTIVIDAD_PARA_RECARGAR_MS })).toBe(true)
    expect(tocaRecargarPorInactividad({ ...base, ahora: INACTIVIDAD_PARA_RECARGAR_MS - 1 })).toBe(false)
    expect(tocaRecargarPorInactividad({ ...base, hayNueva: false, ahora: 1e9 })).toBe(false)
    expect(tocaRecargarPorInactividad({ ...base, hayTrabajoAMedias: true, ahora: 1e9 })).toBe(false)
    expect(tocaRecargarPorInactividad({ ...base, minimo: null, ahora: 1e9 })).toBe(false)
  })

  it("si no puede mirar la pantalla, entiende que hay algo a medias", () => {
    expect(hayTrabajoAMediasEnPantalla({} as Document)).toBe(true)
  })
})
