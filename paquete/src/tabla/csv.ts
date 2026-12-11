// Exportar CSV con la vista actual (GRL-988, TA28). Para abrirlo en Excel de España sin tocar nada: UTF-8 con BOM (las
// tildes y la eñe salen bien), punto y coma de separador y saltos de línea de Windows. Las fechas, con el formato común
// del kit (05/12/2026); las cifras, con coma decimal y sin puntos de miles ni el signo «−» tipográfico, para que Excel
// las lea como números y se puedan sumar.

import { formatoFecha } from "../formato.js"

export type TipoCsv = "texto" | "numero" | "importe" | "fecha"
export type CeldaCsv = string | number | null | undefined
export type HojaCsv = {
  columnas: { titulo: string; tipo: TipoCsv }[]
  filas: CeldaCsv[][]
}

export const SEPARADOR_CSV = ";"
const BOM = "﻿"
const SALTO = "\r\n"

/** Cifra con coma decimal y sin miles: «1234,5», «-3». Importes, siempre con dos decimales: «1234,50». */
function cifra(n: number, tipo: TipoCsv): string {
  if (!Number.isFinite(n)) return ""
  const texto = tipo === "importe" ? n.toFixed(2) : String(Number(n.toFixed(6)))
  return texto.replace(".", ",")
}

/** Entre comillas si lleva separador, comillas o saltos de línea; las comillas, dobladas. */
function citar(t: string): string {
  return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

/**
 * Un texto que empieza por «=», «+», «-» o «@» Excel lo toma por fórmula: se le pone delante un apóstrofo para que salga
 * tal cual y no se ejecute nada al abrir el archivo.
 */
function sinFormula(t: string): string {
  return /^[=+\-@\t\r]/.test(t) ? `'${t}` : t
}

/** Texto de una celda del CSV según el tipo de su columna. */
export function celdaCsv(v: CeldaCsv, tipo: TipoCsv): string {
  if (v === null || v === undefined || v === "") return ""
  if ((tipo === "numero" || tipo === "importe") && typeof v === "number") return cifra(v, tipo)
  if (tipo === "fecha" && typeof v === "string") {
    const f = formatoFecha(v)
    if (f) return f
  }
  return citar(sinFormula(String(v)))
}

/** El CSV entero, con el BOM delante, la fila de títulos y una línea por fila. */
export function crearCsv(hoja: HojaCsv): string {
  const lineas = [
    hoja.columnas.map((c) => citar(sinFormula(c.titulo))).join(SEPARADOR_CSV),
    ...hoja.filas.map((fila) => hoja.columnas.map((c, i) => celdaCsv(fila[i], c.tipo)).join(SEPARADOR_CSV)),
  ]
  return BOM + lineas.join(SALTO) + SALTO
}

/** Nombre del archivo: «<nombre> aaaa-mm-dd.csv», sin caracteres que den problemas. */
export function nombreArchivoCsv(nombre: string, hoy: Date = new Date()): string {
  const dia = hoy.toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" })
  return `${nombre.replace(/[\\/:*?"<>|]/g, " ").trim() || "tabla"} ${dia}.csv`
}

/** Descarga el .csv en el navegador. */
export function descargarCsv(hoja: HojaCsv, archivo: string): void {
  const blob = new Blob([crearCsv(hoja)], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = archivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
