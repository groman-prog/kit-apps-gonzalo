import { describe, expect, it } from "vitest"
import { formatoFecha, formatoFechaCorta, formatoImporte, formatoNumero, leerFecha, leerNumero } from "../formato.js"
import { correoValido, erroresVisibles, iguales, numeroEntre, obligatorio, primerError } from "./logica.js"

describe("formato común", () => {
  it("números e importes en español de España, con el signo menos", () => {
    expect(formatoNumero(1234.5)).toBe("1.234,5")
    expect(formatoNumero(-8)).toBe("−8")
    expect(formatoImporte(1234.5)).toBe("1.234,50\u00a0€")
    expect(formatoImporte(-100)).toBe("−100,00\u00a0€")
    expect(formatoImporte(null)).toBe("")
  })

  it("lee números escritos a mano", () => {
    expect(leerNumero("1.234,5")).toBe(1234.5)
    expect(leerNumero("1234,5")).toBe(1234.5)
    expect(leerNumero("12.5")).toBe(12.5)
    expect(leerNumero("1.234")).toBe(1234)
    expect(leerNumero("−3")).toBe(-3)
    expect(leerNumero("12,50 €")).toBe(12.5)
    expect(leerNumero("doce")).toBeNull()
    expect(leerNumero("")).toBeNull()
  })

  it("fechas: dd/mm/aaaa en tablas y «5 dic» en textos", () => {
    expect(formatoFecha("2026-12-05")).toBe("05/12/2026")
    expect(formatoFecha("2026-02-30")).toBe("")
    expect(formatoFecha("2026-12-05T23:30:00Z")).toBe("06/12/2026")
    expect(formatoFechaCorta("2026-12-05", new Date(2026, 0, 1))).toBe("5 dic")
    expect(formatoFechaCorta("2025-09-21", new Date(2026, 0, 1))).toBe("21 sept 2025")
  })

  it("lee fechas escritas a mano", () => {
    expect(leerFecha("5/12/2026")).toBe("2026-12-05")
    expect(leerFecha("05-12-26")).toBe("2026-12-05")
    expect(leerFecha("2026-12-05")).toBe("2026-12-05")
    expect(leerFecha("31/02/2026")).toBeNull()
    expect(leerFecha("ayer")).toBeNull()
  })
})

describe("comprobaciones del formulario", () => {
  it("enseña el error de un campo solo al salir de él, y todos al enviar (FO5)", () => {
    const errores = { obra: "Escribe la obra", horas: "Escribe un número" }
    expect(erroresVisibles(errores, new Set(), false)).toEqual({})
    expect(erroresVisibles(errores, new Set(["horas"]), false)).toEqual({ horas: "Escribe un número" })
    expect(erroresVisibles(errores, new Set(), true)).toEqual(errores)
  })

  it("el primer error es el primero en pantalla", () => {
    expect(primerError({ horas: "x", obra: "y" }, ["obra", "horas"])).toBe("obra")
    expect(primerError({ otro: "x" }, ["obra"])).toBe("otro")
    expect(primerError({}, ["obra"])).toBeNull()
  })

  it("los mensajes dicen qué pasa y cómo arreglarlo", () => {
    expect(obligatorio("  ", "la obra")).toBe("Escribe la obra")
    expect(obligatorio("Nave", "la obra")).toBeUndefined()
    expect(correoValido("ana@")).toBe("Escribe un correo con este formato: nombre@empresa.es")
    expect(correoValido("ana@empresa.es")).toBeUndefined()
    expect(numeroEntre("-1", 0, null)).toBe("Escribe un número mayor o igual que 0")
    expect(numeroEntre("25", 0, 24)).toBe("Escribe un número menor o igual que 24")
    expect(numeroEntre("abc", 0, 24)).toBe("Escribe un número, por ejemplo 12,5")
    expect(numeroEntre("8,5", 0, 24)).toBeUndefined()
  })

  it("compara valores sin importar el orden de las claves", () => {
    expect(iguales({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 })).toBe(true)
    expect(iguales({ a: 1 }, { a: 2 })).toBe(false)
    expect(iguales({ a: null }, { a: undefined })).toBe(false)
  })
})
