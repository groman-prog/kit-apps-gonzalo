// Reintentos de la copia nocturna con espera creciente (GRL-832, Gonzalo, 10 dic 2026: «que espere 5 minutos y
// lo reintente…, entonces que espere 10…»). La tarea programada llama cada 5 minutos durante la noche: es el reloj de
// los reintentos. La primera llamada hace la copia (copia.ts); cuando está hecha, las demás no hacen nada. Si una
// llamada falla, la siguiente no se intenta hasta pasada la espera, que se dobla en cada fallo seguido: 5, 10, 20
// y 40 minutos. Tras el cuarto fallo seguido no se intenta más esa noche y la revisión de la mañana avisa. Una
// llamada que sale bien pone la cuenta a cero.
import type { ResumenCopia } from "./copia.js"

export const ESPERA_INICIAL_MIN = 5
export const MAX_FALLOS_SEGUIDOS = 4

/** Lo que se guarda en el progreso del día (clave «intentos»). */
export interface EstadoReintentos {
  fallos: number
  /** ISO: antes de esta hora no se vuelve a intentar. */
  siguiente_en: string | null
  ultimo_error: string | null
}

export const ESTADO_INICIAL: EstadoReintentos = { fallos: 0, siguiente_en: null, ultimo_error: null }

/** Minutos de espera tras `fallos` fallos seguidos: 5, 10, 20, 40. */
export function esperaTrasFallos(fallos: number, inicialMin = ESPERA_INICIAL_MIN): number {
  return fallos <= 0 ? 0 : inicialMin * 2 ** (fallos - 1)
}

/** Apunta un fallo: la siguiente tanda espera el doble que la anterior. El motivo nunca lleva claves (lo recorta). */
export function trasFallo(e: EstadoReintentos, ahora: Date, motivo: string): EstadoReintentos {
  const fallos = e.fallos + 1
  return {
    fallos,
    siguiente_en: new Date(ahora.getTime() + esperaTrasFallos(fallos) * 60_000).toISOString(),
    ultimo_error: motivo.slice(0, 300),
  }
}

export type Decision =
  | { intentar: true }
  | { intentar: false; motivo: "esperando" | "agotado"; hasta?: string }

/** ¿Toca intentar ahora? No, si se está esperando tras un fallo o si ya se agotaron los intentos de la noche. */
export function decidirIntento(e: EstadoReintentos, ahora: Date): Decision {
  if (e.fallos >= MAX_FALLOS_SEGUIDOS) return { intentar: false, motivo: "agotado" }
  if (e.siguiente_en && ahora.getTime() < new Date(e.siguiente_en).getTime())
    return { intentar: false, motivo: "esperando", hasta: e.siguiente_en }
  return { intentar: true }
}

/**
 * La copia del día está completa si se anotó sin archivos pendientes. Los fallidos (por ejemplo, un archivo de
 * más de 40 MB) no se arreglan repitiendo: salen en el resumen y la revisión de la mañana avisa.
 */
export function copiaDelDiaCompleta(resumen: Pick<ResumenCopia, "archivos_pendientes"> | null): boolean {
  return !!resumen && resumen.archivos_pendientes === 0
}

/** Tarea programada recomendada (cron, UTC): cada 5 minutos de 01:00 a 04:55 (de 2:00 a 5:55 en España en invierno). */
export const CRON_COPIA = "*/5 1-4 * * *"
