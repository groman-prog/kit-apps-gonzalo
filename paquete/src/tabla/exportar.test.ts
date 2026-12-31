import { describe, expect, it } from "vitest"
import { filasDeLaVista, hojaDeLaVista, type ColumnaExportable } from "./exportar"
import { agruparFilas, aplicarVista, VISTA_VACIA } from "./logica"

// GRL-988: lo que baja «Exportar» es la vista actual. Datos inventados.

type Fila = { id: string; obra: string; horas: number | null; fecha: string | null; estado: string }
const filas: Fila[] = [
  { id: "1", obra: "Nave Ejemplo", horas: 8, fecha: "2026-11-21", estado: "Entregada" },
  { id: "2", obra: "Bloque Ácido", horas: null, fecha: null, estado: "Sin entregar" },
  { id: "3", obra: "Nave Ejemplo", horas: 4, fecha: "2026-12-01", estado: "Validada" },
  { id: "4", obra: "Almacén Prueba", horas: 8, fecha: "2026-11-30", estado: "Entregada" },
]
const obra: ColumnaExportable<Fila> = { id: "obra", titulo: "Obra", tipo: "texto", valor: (f) => f.obra }
const horas: ColumnaExportable<Fila> = { id: "horas", titulo: "Horas", tipo: "numero", valor: (f) => f.horas }
const fecha: ColumnaExportable<Fila> = { id: "fecha", titulo: "Fecha", tipo: "fecha", valor: (f) => f.fecha }
const estado: ColumnaExportable<Fila> = { id: "estado", titulo: "Estado", tipo: "lista", valor: (f) => f.estado }
const acciones: ColumnaExportable<Fila> = { id: "acciones", titulo: "Acciones", tipo: "texto", valor: () => "Abrir", sinExportar: true }
const columnas = [obra, horas, fecha, estado, acciones]

describe("hojaDeLaVista", () => {
  it("con una columna oculta, un filtro y un orden: esas columnas, esas filas y ese orden", () => {
    const vista = { ...VISTA_VACIA, filtros: { obra: { tipo: "texto" as const, texto: "nave" } }, orden: [{ id: "horas", dir: "asc" as const }] }
    const visibles = [estado, obra, horas, acciones] // Fecha oculta; Estado movida delante.
    const resultado = aplicarVista(filas, columnas, vista, visibles)
    const hoja = hojaDeLaVista(resultado, visibles)
    expect(hoja.columnas.map((c) => c.titulo)).toEqual(["Estado", "Obra", "Horas"])
    expect(hoja.filas).toEqual([
      ["Validada", "Nave Ejemplo", 4],
      ["Entregada", "Nave Ejemplo", 8],
    ])
  })

  it("la búsqueda también cuenta y las fechas van en ISO para que el CSV y el Excel les den formato", () => {
    const resultado = aplicarVista(filas, columnas, { ...VISTA_VACIA, busqueda: "almacén" }, columnas)
    expect(hojaDeLaVista(resultado, [obra, fecha]).filas).toEqual([["Almacén Prueba", "2026-11-30"]])
  })

  it("agrupada: grupo a grupo, en el orden de la pantalla, con la columna del grupo delante aunque esté oculta", () => {
    const visibles = [obra, horas]
    const resultado = aplicarVista(filas, columnas, VISTA_VACIA, visibles)
    const grupos = agruparFilas(resultado, estado)
    const hoja = hojaDeLaVista(resultado, visibles, { columna: estado, grupos })
    expect(hoja.columnas.map((c) => c.titulo)).toEqual(["Estado", "Obra", "Horas"])
    expect(hoja.filas.map((f) => f[0])).toEqual(["Entregada", "Entregada", "Sin entregar", "Validada"])
    // Si la columna del grupo ya se ve, no se repite.
    expect(hojaDeLaVista(resultado, [obra, estado], { columna: estado, grupos }).columnas.map((c) => c.titulo)).toEqual(["Obra", "Estado"])
  })

  it("«exportar» de la columna manda sobre el valor de la celda", () => {
    const conExportar: ColumnaExportable<Fila> = { ...horas, exportar: (f) => (f.horas === null ? "sin horas" : f.horas * 2) }
    expect(hojaDeLaVista(filas.slice(0, 2), [conExportar]).filas).toEqual([[16], ["sin horas"]])
  })
})

describe("filasDeLaVista", () => {
  it("sin grupos, las mismas filas y el mismo orden que recibe", () => {
    const resultado = aplicarVista(filas, columnas, { ...VISTA_VACIA, busqueda: "nave" }, columnas)
    expect(filasDeLaVista(resultado).map((f) => f.id)).toEqual(resultado.map((f) => f.id))
    expect(filasDeLaVista(resultado)[0]).toBe(resultado[0])
  })

  it("agrupada, el mismo orden que hojaDeLaVista", () => {
    const resultado = aplicarVista(filas, columnas, VISTA_VACIA, [obra, horas])
    const grupos = agruparFilas(resultado, estado)
    const hoja = hojaDeLaVista(resultado, [obra, horas], { columna: estado, grupos })
    expect(filasDeLaVista(resultado, grupos).map((f) => f.estado)).toEqual(hoja.filas.map((f) => f[0]))
  })

  it("sin filas, lista vacía", () => {
    expect(filasDeLaVista([])).toEqual([])
  })
})
