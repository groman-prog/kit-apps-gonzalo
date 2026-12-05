import { describe, expect, it } from "vitest"
import { PREFERENCIA_VACIA, clavePreferencia, leerPreferencia, preferenciaParaGuardar } from "./preferencias"

const ids = ["obra", "horas", "estado"]

describe("preferencias por usuario (TA31)", () => {
  it("clave versionada por tabla", () => {
    expect(clavePreferencia("validar")).toBe("tabla.validar.v2")
  })
  it("lo que no vale se descarta, nunca rompe", () => {
    expect(leerPreferencia(null, ids)).toEqual(PREFERENCIA_VACIA)
    expect(leerPreferencia("basura", ids)).toEqual(PREFERENCIA_VACIA)
    const p = leerPreferencia(
      {
        vista: {
          orden: [{ id: "horas", dir: "desc" }, { id: "vieja", dir: "asc" }, { id: "horas", dir: "asc" }, { id: "obra", dir: "raro" }],
          filtros: { estado: { tipo: "lista", valores: ["Abierta"] }, horas: { tipo: "numero", min: "x", max: null }, vieja: { tipo: "texto", texto: "a" }, obra: { tipo: "texto", texto: "" } },
          busqueda: 42,
          grupo: "vieja",
          plegados: ["a", "a", 3],
        },
        columnas: { anchos: { obra: 9999, horas: "ancho", vieja: 100 }, ocultas: ["horas", "vieja"], fijas: ["estado"], orden: ["estado", "obra"] },
      },
      ids,
    )
    expect(p.vista).toEqual({ orden: [{ id: "horas", dir: "desc" }], filtros: { estado: { tipo: "lista", valores: ["Abierta"] } }, busqueda: "", grupo: null, plegados: ["a"] })
    expect(p.columnas).toEqual({ anchos: { obra: 480 }, ocultas: ["horas"], fijas: ["estado"], orden: ["estado", "obra"] })
  })
  it("solo se guardan filtros con algo puesto", () => {
    const p = { ...PREFERENCIA_VACIA, vista: { ...PREFERENCIA_VACIA.vista, filtros: { obra: { tipo: "texto" as const, texto: " " } } } }
    expect(preferenciaParaGuardar(p).vista.filtros).toEqual({})
  })
})
