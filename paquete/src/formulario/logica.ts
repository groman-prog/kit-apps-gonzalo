// Lógica pura del formulario común (GRL-837, ficha «Formulario»): comprobaciones iguales en las cuatro apps.
// Sin dependencias.
import { formatoNumero, leerNumero } from "../formato.js"

export type Errores<V> = Partial<Record<keyof V & string, string>>
export type Comprobar<V> = (valores: V) => Errores<V>

/** Errores que se enseñan: solo los de campos que ya se han dejado o, tras enviar, todos (FO5). */
export function erroresVisibles<V>(errores: Errores<V>, tocados: ReadonlySet<string>, enviado: boolean): Errores<V> {
  if (enviado) return errores
  const salida: Errores<V> = {}
  for (const [campo, texto] of Object.entries(errores) as [keyof V & string, string | undefined][])
    if (texto && tocados.has(campo)) salida[campo] = texto
  return salida
}

/** Primer campo con error, en el orden en que salen en pantalla. */
export function primerError<V>(errores: Errores<V>, orden: readonly string[]): string | null {
  for (const campo of orden) if (errores[campo as keyof V & string]) return campo
  const resto = Object.entries(errores).find(([, t]) => Boolean(t))
  return resto ? resto[0] : null
}

export const hayErrores = <V>(errores: Errores<V>) => Object.values(errores).some(Boolean)

/** Compara valores de formulario sin importar el orden de las claves. */
export function iguales(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  if (ka.length !== kb.length) return false
  return ka.every((k) => iguales((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

// ---- Reglas habituales. Cada una dice qué pasa y cómo arreglarlo (FO5). ----

export const obligatorio = (valor: unknown, que: string): string | undefined =>
  valor === null || valor === undefined || (typeof valor === "string" && valor.trim() === "") ? `Escribe ${que}` : undefined

export function correoValido(valor: string): string | undefined {
  if (!valor.trim()) return undefined
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim()) ? undefined : "Escribe un correo con este formato: nombre@empresa.es"
}

export function numeroEntre(valor: string, min: number | null, max: number | null): string | undefined {
  if (!valor.trim()) return undefined
  const n = leerNumero(valor)
  if (n === null) return "Escribe un número, por ejemplo 12,5"
  if (min !== null && n < min) return min === 0 ? "Escribe un número mayor o igual que 0" : `Escribe un número mayor o igual que ${formatoNumero(min)}`
  if (max !== null && n > max) return `Escribe un número menor o igual que ${formatoNumero(max)}`
  return undefined
}
