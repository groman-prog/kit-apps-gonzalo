import { describe, expect, it } from "vitest"
import { celdaCsv, crearCsv, nombreArchivoCsv, SEPARADOR_CSV } from "./csv"

// GRL-988: CSV para Excel de España. Datos inventados.

describe("celdaCsv", () => {
  it("cifras con coma decimal, sin miles ni «−»; importes con dos decimales", () => {
    expect(celdaCsv(1234.5, "numero")).toBe("1234,5")
    expect(celdaCsv(-3, "numero")).toBe("-3")
    expect(celdaCsv(0.1 + 0.2, "numero")).toBe("0,3")
    expect(celdaCsv(1234.5, "importe")).toBe("1234,50")
    expect(celdaCsv(Number.NaN, "numero")).toBe("")
  })
  it("fechas con el formato común del kit; con hora, el día en Madrid", () => {
    expect(celdaCsv("2026-12-05", "fecha")).toBe("05/12/2026")
    expect(celdaCsv("2026-12-05T23:30:00Z", "fecha")).toBe("06/12/2026")
    expect(celdaCsv("sin fecha", "fecha")).toBe("sin fecha")
  })
  it("vacío para null, undefined y texto vacío", () => {
    expect(celdaCsv(null, "texto")).toBe("")
    expect(celdaCsv(undefined, "numero")).toBe("")
    expect(celdaCsv("", "texto")).toBe("")
  })
  it("entre comillas lo que lleva punto y coma, comillas o saltos; las comillas, dobladas", () => {
    expect(celdaCsv("Nave; Ejemplo", "texto")).toBe('"Nave; Ejemplo"')
    expect(celdaCsv('Dice "hola"', "texto")).toBe('"Dice ""hola"""')
    expect(celdaCsv("dos\nlíneas", "texto")).toBe('"dos\nlíneas"')
    expect(celdaCsv("Peñíscola, Ávila", "texto")).toBe("Peñíscola, Ávila")
  })
  it("un texto que Excel tomaría por fórmula sale tal cual, con un apóstrofo delante", () => {
    expect(celdaCsv("=SUMA(A1)", "texto")).toBe("'=SUMA(A1)")
    expect(celdaCsv("-5 kg", "texto")).toBe("'-5 kg")
    expect(celdaCsv("@persona", "texto")).toBe("'@persona")
    expect(celdaCsv(-5, "numero")).toBe("-5")
  })
})

describe("crearCsv", () => {
  it("BOM, punto y coma, títulos en la primera línea y saltos de Windows", () => {
    const csv = crearCsv({
      columnas: [
        { titulo: "Obra", tipo: "texto" },
        { titulo: "Horas", tipo: "numero" },
        { titulo: "Importe", tipo: "importe" },
        { titulo: "Fecha", tipo: "fecha" },
      ],
      filas: [
        ["Nave Ejemplo", 7.5, 100.5, "2026-11-21"],
        ["Bloque Ácido", null, 20, null],
      ],
    })
    expect(SEPARADOR_CSV).toBe(";")
    expect(csv.startsWith("﻿")).toBe(true)
    expect(csv.slice(1).split("\r\n")).toEqual(["Obra;Horas;Importe;Fecha", "Nave Ejemplo;7,5;100,50;21/11/2026", "Bloque Ácido;;20,00;", ""])
  })
  it("nombre del archivo con el día de Madrid y sin caracteres raros", () => {
    expect(nombreArchivoCsv("Existencias: hoy", new Date("2026-12-05T10:00:00Z"))).toBe("Existencias  hoy 2026-12-05.csv")
    expect(nombreArchivoCsv("", new Date("2026-12-05T10:00:00Z"))).toBe("tabla 2026-12-05.csv")
  })
})
