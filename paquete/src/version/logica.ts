// Aviso de versión nueva (GRL-556, GRL-1003): lógica pura, sin navegador.
// La app no necesita generar nada al compilar: los archivos de la app llevan huella en el nombre
// (`/assets/index-a1b2c3.js`), así que si cambian las direcciones del HTML publicado, hay versión nueva.
// Si el HTML trae `data-commit-sha` (Lovable lo pone al publicar), también cuenta.

/** Cada cuánto se mira si hay versión nueva con la pestaña a la vista. */
export const CADA_CUANTO_MS = 5 * 60 * 1000
/** Al volver a la pestaña, se mira solo si la última vez fue hace más de esto. */
export const MINIMO_ENTRE_COMPROBACIONES_MS = 60 * 1000
/** Tras recargar por un trozo que no carga, no se vuelve a recargar sola hasta pasado este tiempo. */
export const VENTANA_RECARGA_MS = 5 * 60 * 1000

export const TEXTOS_VERSION = {
  aviso: "Hay una versión nueva de la app. Recarga para usarla.",
  recargar: "Recargar",
} as const

const ARCHIVO_DE_LA_APP = /(?:https?:\/\/[^\s"'()<>/]+)?\/assets\/[^"'()\s<>?#]+\.(?:js|mjs|css)/g
const COMMIT = /data-commit-sha=["']([^"']+)["']/

/**
 * Huella de la versión que sirve un HTML: el commit (si lo trae) y las direcciones de los archivos de la app,
 * ordenadas y sin repetir. `null` si no hay nada con huella (por ejemplo, en el servidor de desarrollo).
 */
export function huellaVersion(html: string): string | null {
  const commit = COMMIT.exec(html)?.[1] ?? ""
  const archivos = new Set<string>()
  for (const encontrado of html.matchAll(ARCHIVO_DE_LA_APP)) archivos.add(encontrado[0])
  if (!commit && archivos.size === 0) return null
  return [commit, ...[...archivos].sort()].join("|")
}

/** Hay versión nueva solo si se conocen las dos huellas y son distintas. */
export function hayVersionNueva(cargada: string | null, publicada: string | null): boolean {
  return cargada !== null && publicada !== null && cargada !== publicada
}

/** Si toca mirar otra vez: nunca se ha mirado, o la última vez fue hace al menos `minimo`. */
export function tocaComprobar(ultima: number | null, ahora: number, minimo = MINIMO_ENTRE_COMPROBACIONES_MS): boolean {
  return ultima === null || ahora - ultima >= minimo
}

const TROZO_QUE_NO_CARGA = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /unable to preload css/i,
  /loading (css )?chunk \S+ failed/i,
  /chunkloaderror/i,
]

/** Si el fallo es de un trozo de la app que ya no existe (pasa justo después de publicar). */
export function esTrozoQueNoCarga(error: unknown): boolean {
  const texto =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === "string"
        ? error
        : typeof error === "object" && error !== null && "message" in error
          ? String((error as { message: unknown }).message)
          : ""
  return TROZO_QUE_NO_CARGA.some((patron) => patron.test(texto))
}

/** Recarga sola solo una vez: si ya lo hizo hace menos de `ventana`, deja que salga el aviso. */
export function puedeRecargarSola(ultimaRecarga: number | null, ahora: number, ventana = VENTANA_RECARGA_MS): boolean {
  return ultimaRecarga === null || !Number.isFinite(ultimaRecarga) || ahora - ultimaRecarga >= ventana
}

/** Con versión nueva, si nadie toca la app en este tiempo, se recarga sola (Gonzalo, 11 dic 2026: 60 minutos). */
export const INACTIVIDAD_PARA_RECARGAR_MS = 60 * 60 * 1000

/**
 * Recarga sola por inactividad solo si hay versión nueva, nadie ha tocado la app en `minimo` y no hay trabajo a
 * medias (un formulario con cambios, un diálogo abierto o el cursor en un campo).
 */
export function tocaRecargarPorInactividad({
  hayNueva,
  ultimaActividad,
  ahora,
  hayTrabajoAMedias,
  minimo = INACTIVIDAD_PARA_RECARGAR_MS,
}: {
  hayNueva: boolean
  ultimaActividad: number
  ahora: number
  hayTrabajoAMedias: boolean
  minimo?: number | null
}): boolean {
  return hayNueva && minimo !== null && !hayTrabajoAMedias && ahora - ultimaActividad >= minimo
}
