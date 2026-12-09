// Agentes de IA, la parte sin red ni base (GRL-950). Los agentes trabajan dentro de cada app y Control Center los
// gobierna: interruptor, modelo, instrucciones con versiones, autonomía y topes. Aquí se lee la configuración que
// manda Control Center (copia local en la tabla agente_config de la app), se decide si el agente puede trabajar, se
// compone el texto que recibe el modelo y se calcula el coste estimado. Decisiones de Gonzalo del 9 dic 2026.

/** «propone»: deja una propuesta que una persona acepta o cambia. «actua»: hace el trabajo solo (se puede deshacer). */
export type Autonomia = "propone" | "actua"

export const AUTONOMIAS: readonly Autonomia[] = ["propone", "actua"]

/** Lo que trae la fila de agente_config, ya comprobado. Los importes van en millonésimas de euro («micros»). */
export type ConfigAgente = {
  clave: string
  activo: boolean
  modelo: string
  instrucciones: string
  version: number
  autonomia: Autonomia | null
  topeGastoDiaMicros: number | null
  topeTiempoMs: number | null
  /** Precio por millón de tokens, en micros. Sin precio, el coste queda sin calcular (null). */
  precio: { entradaMicrosMillon: number; salidaMicrosMillon: number } | null
}

/** Lo que el agente usa si Control Center aún no ha mandado nada (o la tabla no existe). */
export type PorDefecto = { modelo: string; autonomia: Autonomia; tiempoMs: number }

/** Configuración con la que trabaja de verdad una ejecución: la de Control Center, rellenada con la de la app. */
export type ConfigEfectiva = {
  activo: boolean
  modelo: string
  instrucciones: string
  version: number
  autonomia: Autonomia
  topeGastoDiaMicros: number | null
  tiempoMs: number
  precio: ConfigAgente["precio"]
}

/** Límites del tope de tiempo, iguales a los de la base (check de agente_config). */
export const TIEMPO_MINIMO_MS = 1_000
export const TIEMPO_MAXIMO_MS = 300_000

function entero(v: unknown, minimo = 0): number | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v
  return typeof n === "number" && Number.isFinite(n) && Number.isInteger(n) && n >= minimo ? n : null
}

function texto(v: unknown): string {
  return typeof v === "string" ? v : ""
}

/**
 * Lee una fila de agente_config tal como la devuelve Supabase (bigint puede llegar como texto). Si la fila no es
 * válida devuelve null y el agente trabaja con los valores de la app.
 */
export function leerConfig(fila: unknown): ConfigAgente | null {
  if (!fila || typeof fila !== "object") return null
  const f = fila as Record<string, unknown>
  const clave = texto(f["clave"])
  if (!clave || typeof f["activo"] !== "boolean") return null
  const autonomia = AUTONOMIAS.find((a) => a === f["autonomia"]) ?? null
  const entrada = entero(f["precio_entrada_micros_millon"])
  const salida = entero(f["precio_salida_micros_millon"])
  return {
    clave,
    activo: f["activo"],
    modelo: texto(f["modelo"]).trim(),
    instrucciones: texto(f["instrucciones"]),
    version: entero(f["version"]) ?? 0,
    autonomia,
    topeGastoDiaMicros: entero(f["tope_gasto_dia_micros"]),
    topeTiempoMs: entero(f["tope_tiempo_ms"], TIEMPO_MINIMO_MS),
    precio: entrada === null || salida === null ? null : { entradaMicrosMillon: entrada, salidaMicrosMillon: salida },
  }
}

/**
 * Junta lo que manda Control Center con lo que trae el código del agente. Una autonomía que el código no soporta no
 * se usa nunca: vale la de la app. Sin fila, el agente está encendido y trabaja como hoy.
 */
export function configEfectiva(
  config: ConfigAgente | null,
  porDefecto: PorDefecto,
  autonomias: readonly Autonomia[],
): ConfigEfectiva {
  const autonomia = config?.autonomia && autonomias.includes(config.autonomia) ? config.autonomia : porDefecto.autonomia
  const tiempo = config?.topeTiempoMs ?? porDefecto.tiempoMs
  return {
    activo: config?.activo ?? true,
    modelo: config?.modelo || porDefecto.modelo,
    instrucciones: config?.instrucciones ?? "",
    version: config?.version ?? 0,
    autonomia,
    topeGastoDiaMicros: config?.topeGastoDiaMicros ?? null,
    tiempoMs: Math.min(Math.max(tiempo, TIEMPO_MINIMO_MS), TIEMPO_MAXIMO_MS),
    precio: config?.precio ?? null,
  }
}

export type MotivoParada = "apagado" | "tope_gasto"

/** ¿Puede trabajar? Apagado desde Control Center o con el gasto de hoy en el tope: no se llama al modelo. */
export function puedeEjecutar(
  config: Pick<ConfigEfectiva, "activo" | "topeGastoDiaMicros">,
  gastoHoyMicros: number,
): { ok: true } | { ok: false; motivo: MotivoParada } {
  if (!config.activo) return { ok: false, motivo: "apagado" }
  if (config.topeGastoDiaMicros !== null && gastoHoyMicros >= config.topeGastoDiaMicros)
    return { ok: false, motivo: "tope_gasto" }
  return { ok: true }
}

/** Lo que se le dice a la persona cuando el agente no trabaja. */
export function mensajeDeParada(motivo: MotivoParada): string {
  return motivo === "apagado"
    ? "Este agente de IA está apagado. Se puede seguir sin él."
    : "Este agente de IA ha llegado a su tope de gasto de hoy. Se puede seguir sin él."
}

/** Cabecera del bloque de instrucciones de Control Center dentro del texto que recibe el modelo. */
export const CABECERA_INSTRUCCIONES =
  "Instrucciones de este proceso. Si alguna choca con el formato de salida o con las reglas de arriba, mandan el formato y las reglas:"

/**
 * El texto de sistema que recibe el modelo: el del agente (en el código de la app) y, si las hay, las instrucciones
 * de Control Center debajo. Sin instrucciones, es exactamente el del agente: el primer día nada cambia.
 */
export function componerSistema(p: { base: string; instrucciones: string }): string {
  const instrucciones = p.instrucciones.trim()
  return instrucciones ? `${p.base}\n\n${CABECERA_INSTRUCCIONES}\n${instrucciones}` : p.base
}

/**
 * Coste estimado de una llamada en micros (millonésimas de euro), redondeado hacia arriba. Sin precio o sin el uso
 * que informa la pasarela, null: no se inventa. Es estimado: Lovable cobra en créditos del espacio.
 */
export function costeMicros(
  uso: { entrada: number | null; salida: number | null } | null,
  precio: ConfigAgente["precio"],
): number | null {
  if (!uso || !precio || uso.entrada === null || uso.salida === null) return null
  return Math.ceil((uso.entrada * precio.entradaMicrosMillon + uso.salida * precio.salidaMicrosMillon) / 1_000_000)
}

/** El mensaje de un error para el rastro y la pantalla, en una línea y corto. */
export function mensajeDeError(error: unknown): string {
  const t = error instanceof Error ? error.message : typeof error === "string" ? error : ""
  return ((t.split("\n")[0] ?? "").trim() || "Error sin mensaje").slice(0, 500)
}
