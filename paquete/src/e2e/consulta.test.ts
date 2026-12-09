import { describe, expect, it } from "vitest"
import { consultar, cumple } from "./consulta"

const FILAS = [
  { id: 1, nombre: "Obra Norte", estado: "abierta", importe: 120.5, cerrada_en: null, activo: true },
  { id: 2, nombre: "obra sur", estado: "cerrada", importe: 80, cerrada_en: "2026-11-30", activo: false },
  { id: 3, nombre: "Nave Este", estado: "abierta", importe: 300, cerrada_en: null, activo: true },
]

const q = (texto: string) => consultar(FILAS, new URLSearchParams(texto))
const ids = (texto: string) => q(texto).filas.map((f) => f.id)

describe("consulta de mentira (GRL-929)", () => {
  it("filtros sencillos", () => {
    expect(ids("estado=eq.abierta")).toEqual([1, 3])
    expect(ids("estado=neq.abierta")).toEqual([2])
    expect(ids("importe=gt.100")).toEqual([1, 3])
    expect(ids("importe=lte.120.5")).toEqual([1, 2])
    expect(ids("id=in.(1,3)")).toEqual([1, 3])
    expect(ids("cerrada_en=is.null")).toEqual([1, 3])
    expect(ids("cerrada_en=not.is.null")).toEqual([2])
    expect(ids("activo=is.false")).toEqual([2])
    expect(ids("nombre=ilike.*obra*")).toEqual([1, 2])
    expect(ids("nombre=like.Obra*")).toEqual([1])
    expect(ids("cerrada_en=gte.2026-11-01")).toEqual([2])
  })

  it("varios filtros a la vez y or", () => {
    expect(ids("estado=eq.abierta&importe=gt.200")).toEqual([3])
    expect(ids("or=(estado.eq.cerrada,importe.gt.200)")).toEqual([2, 3])
    expect(ids("or=(id.eq.1,and(estado.eq.abierta,importe.gt.200))")).toEqual([1, 3])
  })

  it("orden, límite y total", () => {
    expect(ids("order=importe.desc")).toEqual([3, 1, 2])
    expect(ids("order=estado.asc,importe.desc")).toEqual([3, 1, 2])
    expect(ids("order=cerrada_en.asc.nullslast")).toEqual([2, 1, 3])
    expect(ids("order=cerrada_en.asc.nullsfirst")).toEqual([1, 3, 2])
    expect(q("order=id.asc&limit=1&offset=1")).toEqual({ filas: [FILAS[1]], total: 3 })
  })

  it("no filtra por select ni por lo que no entiende", () => {
    expect(ids("select=id,nombre,obra(nombre)")).toEqual([1, 2, 3])
    expect(cumple("x", "fts.algo")).toBe(true)
  })
})
