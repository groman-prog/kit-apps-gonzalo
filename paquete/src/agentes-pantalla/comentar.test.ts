import { describe, expect, it } from "vitest"

import { MAX_COMENTARIO, columnasDeMedida } from "../agentes/index"
import { MAX_COMENTARIO_PANTALLA, errorComentario, limpiarComentario, resumenComentario } from "./index"

describe("comentar la propuesta", () => {
  it("limpia los bordes y vacío es sin comentario", () => {
    expect(limpiarComentario("  Venía en cajas.  ")).toBe("Venía en cajas.")
    expect(limpiarComentario("   ")).toBe("")
  })
  it("avisa si pasa del máximo, igual que el servidor", () => {
    expect(MAX_COMENTARIO_PANTALLA).toBe(MAX_COMENTARIO)
    expect(errorComentario("x".repeat(2000))).toBeNull()
    expect(errorComentario("x".repeat(2001))).toBe("Escribe como mucho 2000 caracteres (llevas 2001).")
    expect(() => columnasDeMedida({ resultado: "acierto", comentario: "x".repeat(2000) })).not.toThrow()
  })
  it("resume en una línea", () => {
    expect(resumenComentario("Venía\nen   cajas.")).toBe("Venía en cajas.")
    expect(resumenComentario("x".repeat(100), 10)).toBe("xxxxxxxxx…")
  })
})
