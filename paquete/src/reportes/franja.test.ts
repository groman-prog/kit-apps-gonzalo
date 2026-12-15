import { describe, expect, it } from "vitest"

import { franjaDeRespuestas, guardarIds, leerIds, pendientesDeAvisos, pendientesDeReportes, type Almacen, type Reporte } from "./index"

// GRL-1051: la franja de Core Arrebola (GRL-965) en el kit, con las mismas pruebas.
const aviso = (id: string, tipo: string, reporte_id: string | null) => ({ id, tipo, reporte_id })

const reporte = (id: string, extra: Partial<Reporte> = {}): Reporte => ({
  id,
  tipo: "fallo",
  texto: "Inventado",
  pantalla: null,
  estado: "en_curso",
  respuesta: null,
  respondidoEn: null,
  creado: "2026-12-01T10:00:00Z",
  mensajes: [],
  ...extra,
})

describe("franjaDeRespuestas con avisos (Core Arrebola y Terrats)", () => {
  it("sin avisos, o solo de administración, no hay franja", () => {
    expect(franjaDeRespuestas(pendientesDeAvisos([]), new Set())).toBeNull()
    expect(franjaDeRespuestas(pendientesDeAvisos([aviso("1", "reporte_contestado", "r1")]), new Set())).toBeNull()
  })

  it("un reporte (aunque tenga dos avisos) lleva a su hilo", () => {
    const f = franjaDeRespuestas(pendientesDeAvisos([aviso("1", "reporte", "r1"), aviso("2", "reporte_hilo", "r1")]), new Set())
    expect(f).toEqual({ texto: "Tienes una respuesta a tu reporte", boton: "Ver respuesta", reporteId: "r1", reportes: 1, ids: ["1", "2"] })
  })

  it("varios reportes llevan a «Mis reportes»", () => {
    const f = franjaDeRespuestas(pendientesDeAvisos([aviso("1", "reporte", "r1"), aviso("2", "reporte_hilo", "r2")]), new Set())
    expect(f).toMatchObject({ texto: "Tienes respuestas en 2 reportes", boton: "Ver mis reportes", reporteId: null })
  })

  it("los avisos ocultos no cuentan", () => {
    expect(franjaDeRespuestas(pendientesDeAvisos([aviso("1", "reporte", "r1")]), new Set(["1"]))).toBeNull()
  })
})

describe("pendientesDeReportes (CSE y el molde)", () => {
  it("solo cuentan los reportes cuya última palabra es nuestra", () => {
    const sinRespuesta = reporte("a")
    const respondido = reporte("b", { estado: "resuelto", respuesta: "Hecho", respondidoEn: "2026-12-02T10:00:00Z" })
    const contestado = reporte("c", {
      mensajes: [
        { id: "m1", de: "admin", texto: "¿Más datos?", creado: "2026-12-02T10:00:00Z" },
        { id: "m2", de: "autor", texto: "Sí", creado: "2026-12-03T10:00:00Z" },
      ],
    })
    expect(pendientesDeReportes([sinRespuesta, respondido, contestado])).toEqual([
      { id: "b@2026-12-02T10:00:00Z", reporteId: "b" },
    ])
  })

  it("una respuesta nueva vuelve a sacar la franja aunque se ocultara la anterior", () => {
    const antes = reporte("b", { respuesta: "Hecho", respondidoEn: "2026-12-02T10:00:00Z" })
    const ocultos = new Set(pendientesDeReportes([antes]).map((p) => p.id))
    expect(franjaDeRespuestas(pendientesDeReportes([antes]), ocultos)).toBeNull()
    const despues = { ...antes, mensajes: [{ id: "m", de: "admin" as const, texto: "Otra cosa", creado: "2026-12-05T10:00:00Z" }] }
    expect(franjaDeRespuestas(pendientesDeReportes([despues]), ocultos)).toMatchObject({ reporteId: "b", boton: "Ver respuesta" })
  })
})

describe("ids guardados en el navegador", () => {
  const memoria = (): Almacen & { datos: Map<string, string> } => {
    const datos = new Map<string, string>()
    return { datos, getItem: (c) => datos.get(c) ?? null, setItem: (c, v) => void datos.set(c, v) }
  }

  it("guarda y lee; lo roto o sin almacén es vacío", () => {
    const a = memoria()
    const todos = guardarIds(a, "k", new Set(["1"]), ["2"])
    expect([...todos]).toEqual(["1", "2"])
    expect([...leerIds(a, "k")]).toEqual(["1", "2"])
    a.datos.set("k", "no es json")
    expect(leerIds(a, "k").size).toBe(0)
    expect(leerIds(null, "k").size).toBe(0)
  })

  it("si no se puede guardar, devuelve la lista igual", () => {
    const roto: Almacen = { getItem: () => null, setItem: () => { throw new Error("lleno") } }
    expect([...guardarIds(roto, "k", new Set(), ["1"])]).toEqual(["1"])
  })
})
