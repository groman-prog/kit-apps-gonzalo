/*
 * Franja «Tienes una respuesta a tu reporte» (GRL-965 en Core Arrebola; al kit en GRL-1051). Solo lógica pura;
 * la franja está en `aviso-respuesta.tsx`.
 *
 * Sale cuando quien tiene la sesión tiene respuestas sin leer a sus reportes. Cada app dice qué es «sin leer»:
 *   - Con tabla `notificacion` (Core Arrebola, Terrats): los avisos sin leer de tipo `reporte` y `reporte_hilo`
 *     (no los de «un usuario ha contestado», que son de administración): `pendientesDeAvisos`.
 *   - Sin esa tabla (CSE y el molde): los reportes cuya última palabra es nuestra (`tieneNovedad`, lo mismo que la
 *     campanita): `pendientesDeReportes`.
 */
import { tieneNovedad, ultimaActividad, type Reporte } from "./logica.js"

/** Algo sin leer: su id (el que se oculta) y el reporte al que lleva. */
export interface PendienteRespuesta {
  id: string
  reporteId: string | null
}

/** Qué decir y adónde llevar. */
export interface FranjaRespuestas {
  texto: string
  boton: string
  /** Con un solo reporte, su id (la franja abre su hilo); con varios, null (lleva a la lista). */
  reporteId: string | null
  /** Cuántos reportes tienen respuesta sin leer. */
  reportes: number
  /** Lo que se oculta con la X. */
  ids: string[]
}

/** Textos de la franja, con la clave en español (`{n}`, el número de reportes) para las apps con varios idiomas. */
export const TEXTOS_FRANJA = {
  uno: "Tienes una respuesta a tu reporte",
  varios: "Tienes respuestas en {n} reportes",
  verUno: "Ver respuesta",
  verVarios: "Ver mis reportes",
  ocultar: "Ocultar aviso",
} as const

/** Un aviso de la tabla `notificacion` tal como lo lee la app. */
export interface AvisoSinLeer {
  id: string
  tipo: string
  reporte_id: string | null
}

/** Apps con tabla `notificacion`: los avisos de respuesta a reportes propios (no los de administración). */
export function pendientesDeAvisos(avisos: readonly AvisoSinLeer[]): PendienteRespuesta[] {
  return avisos
    .filter((a) => a.tipo !== "reporte_contestado")
    .map((a) => ({ id: a.id, reporteId: a.reporte_id }))
}

/**
 * Apps sin tabla `notificacion`: los reportes con algo nuestro sin contestar. El id lleva la hora de la última
 * novedad, así una respuesta nueva vuelve a sacar la franja aunque la anterior se ocultara.
 */
export function pendientesDeReportes(reportes: readonly Reporte[]): PendienteRespuesta[] {
  return reportes.filter(tieneNovedad).map((r) => ({ id: `${r.id}@${ultimaActividad(r)}`, reporteId: r.id }))
}

/**
 * Con un solo reporte, «Tienes una respuesta a tu reporte» y «Ver respuesta», que abre su hilo; con varios,
 * «Tienes respuestas en N reportes» y «Ver mis reportes». Lo ocultado no cuenta. Sin nada, null.
 */
export function franjaDeRespuestas(
  pendientes: readonly PendienteRespuesta[],
  ocultos: ReadonlySet<string>,
): FranjaRespuestas | null {
  const visibles = pendientes.filter((p) => !ocultos.has(p.id))
  if (visibles.length === 0) return null
  const reportes = new Set(visibles.map((p) => p.reporteId ?? p.id))
  const ids = visibles.map((p) => p.id)
  if (reportes.size === 1) {
    return { texto: TEXTOS_FRANJA.uno, boton: TEXTOS_FRANJA.verUno, reporteId: visibles[0]?.reporteId ?? null, reportes: 1, ids }
  }
  return {
    texto: TEXTOS_FRANJA.varios.replace("{n}", String(reportes.size)),
    boton: TEXTOS_FRANJA.verVarios,
    reporteId: null,
    reportes: reportes.size,
    ids,
  }
}

/** Lo mínimo de `sessionStorage` o `localStorage`. */
export interface Almacen {
  getItem: (clave: string) => string | null
  setItem: (clave: string, valor: string) => void
}

/** Lee la lista de ids guardada; si no hay o está rota, vacía. */
export function leerIds(almacen: Almacen | null | undefined, clave: string): Set<string> {
  try {
    const v: unknown = JSON.parse(almacen?.getItem(clave) ?? "[]")
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [])
  } catch {
    return new Set()
  }
}

/** Añade ids a la lista guardada y devuelve la lista nueva. Si no se puede guardar, la devuelve igual. */
export function guardarIds(almacen: Almacen | null | undefined, clave: string, actuales: ReadonlySet<string>, nuevos: readonly string[]): Set<string> {
  const todos = new Set([...actuales, ...nuevos])
  try {
    almacen?.setItem(clave, JSON.stringify([...todos]))
  } catch {
    // Sin almacenamiento: se oculta solo hasta cambiar de pantalla.
  }
  return todos
}
