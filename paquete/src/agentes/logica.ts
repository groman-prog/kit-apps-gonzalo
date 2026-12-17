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

export type MotivoParada = "apagado" | "tope_gasto" | "modelo"

/**
 * Modelos que sirven para los agentes (GRL-1097, 17 dic 2026). Los agentes piden la respuesta con una herramienta de
 * función en Chat Completions de la pasarela de Lovable, y no todos los modelos la admiten: los GPT-6 solo admiten
 * `tools: []` ahí (contratos de `@lovable.dev/ai-gateway` 0.3.6), así que fallaban con un 400 de madrugada. Lista de
 * los que sí: GPT-5 (5.4, 5.5, 5.6 Luna, Sol y Terra…), `openai/chat-latest` y los Gemini de texto. Un modelo nuevo
 * no sirve hasta que se comprueba y se añade aquí (y en la puerta `agentes-control-center` del molde).
 */
export const PREFIJOS_MODELO_AGENTES = ["openai/gpt-5", "openai/chat-latest", "google/gemini-"] as const

/** ¿Sirve este modelo para los agentes? Ni de imagen, voz, vídeo ni incrustaciones, aunque empiecen igual. */
export function modeloAdmiteHerramientas(modelo: string): boolean {
  const m = modelo.trim().toLowerCase()
  if (/(image|tts|embedding|transcribe|veo)/.test(m)) return false
  return PREFIJOS_MODELO_AGENTES.some((p) => m.startsWith(p))
}

/** Por qué no se acepta un modelo, en llano, para Control Center y para el rastro. */
export function mensajeModeloNoVale(modelo: string): string {
  return `El modelo ${modelo.trim()} no sirve para los agentes: no admite la respuesta con herramienta (los GPT-6 no la admiten). Elige un GPT-5.6 o un Gemini.`
}

/**
 * ¿Puede trabajar? Apagado desde Control Center, con un modelo que no sirve o con el gasto de hoy en el tope: no se
 * llama al modelo.
 */
export function puedeEjecutar(
  config: Pick<ConfigEfectiva, "activo" | "topeGastoDiaMicros"> & { modelo?: string },
  gastoHoyMicros: number,
): { ok: true } | { ok: false; motivo: MotivoParada } {
  if (!config.activo) return { ok: false, motivo: "apagado" }
  if (config.modelo !== undefined && !modeloAdmiteHerramientas(config.modelo)) return { ok: false, motivo: "modelo" }
  if (config.topeGastoDiaMicros !== null && gastoHoyMicros >= config.topeGastoDiaMicros)
    return { ok: false, motivo: "tope_gasto" }
  return { ok: true }
}

/** Lo que se le dice a la persona cuando el agente no trabaja. */
export function mensajeDeParada(motivo: MotivoParada, modelo?: string): string {
  if (motivo === "apagado") return "Este agente de IA está apagado. Se puede seguir sin él."
  if (motivo === "modelo")
    return `${mensajeModeloNoVale(modelo ?? "elegido")} Mientras, se sigue sin la IA.`
  return "Este agente de IA ha llegado a su tope de gasto de hoy. Se puede seguir sin él."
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

// ---------- Medir el éxito (GRL-1012) ----------

/** Cómo salió una propuesta: se usó tal cual, se usó con cambios o no se usó. */
export type ResultadoPropuesta = "acierto" | "corregida" | "rechazada"

export const RESULTADOS: readonly ResultadoPropuesta[] = ["acierto", "corregida", "rechazada"]

/** «revision»: lo que decidió la persona al revisarla. «despues»: lo que confirman más tarde los datos de la app. */
export type Etapa = "revision" | "despues"

/** Qué es un acierto para un agente y qué campos de su propuesta puede corregir una persona. */
export type Exito = { queEsUnAcierto: string; campos: readonly string[] }

/** La medida de una decisión: va con el rastro de la decisión, en sus columnas propias. */
export type Medida = {
  resultado: ResultadoPropuesta
  etapa?: Etapa
  /** Para una propuesta de varias filas: cuántas estaban bien y cuántas había. */
  aciertos?: number
  total?: number
  camposCorregidos?: readonly string[]
  /** La opinión de quien revisó, sin nombres de personas. Vacío cuenta como sin comentario. */
  comentario?: string | null
  /**
   * Cómo dejó la persona los campos que corrigió ({ campo: valor }), para saber qué era lo correcto (GRL-1089). Sin
   * datos personales: quítalos aquí como en el rastro. `compararPropuesta` lo da hecho.
   */
  valorFinal?: Record<string, unknown> | null
}

/** Tamaño máximo del valor final, en caracteres de JSON (la base admite hasta unos 20 kB). */
export const MAX_VALOR_FINAL = 15000

export const MAX_COMENTARIO = 2000

/** Comprueba la definición de éxito de un agente. Devuelve el motivo del error o null si vale. */
export function errorDeExito(exito: Exito | undefined): string | null {
  if (!exito) return "falta qué es un acierto (exito)"
  const que = exito.queEsUnAcierto.trim()
  if (que.length === 0 || que.length > 500) return "qué es un acierto debe tener entre 1 y 500 caracteres"
  if (exito.campos.some((c) => c.trim() === "" || c.length > 60)) return "hay un campo corregible vacío o muy largo"
  if (new Set(exito.campos).size !== exito.campos.length) return "hay campos corregibles repetidos"
  return null
}

/** Las columnas de agente_decision para una medida, ya comprobada. Lanza un Error en español si no vale. */
export function columnasDeMedida(medida: Medida): Record<string, unknown> {
  if (!RESULTADOS.includes(medida.resultado)) throw new Error("El resultado de la propuesta no es válido.")
  const { aciertos, total } = medida
  const valido = (n: number | undefined) => n === undefined || (Number.isSafeInteger(n) && n >= 0)
  const descuadre = aciertos !== undefined && total !== undefined && aciertos > total
  if (!valido(aciertos) || !valido(total) || total === 0 || descuadre)
    throw new Error("Los aciertos y el total de la propuesta no cuadran.")
  const campos = [...new Set(medida.camposCorregidos ?? [])]
  if (campos.length > 50) throw new Error("Hay demasiados campos corregidos.")
  const comentario = (medida.comentario ?? "").trim()
  if (comentario.length > MAX_COMENTARIO)
    throw new Error(`El comentario no puede pasar de ${MAX_COMENTARIO} caracteres.`)
  const valorFinal = medida.valorFinal ?? null
  if (valorFinal !== null) {
    if (typeof valorFinal !== "object" || Array.isArray(valorFinal))
      throw new Error("El valor final de la propuesta tiene que ser una lista de campos.")
    if (JSON.stringify(valorFinal).length > MAX_VALOR_FINAL) throw new Error("El valor final de la propuesta es demasiado largo.")
  }
  return {
    resultado: medida.resultado,
    etapa: medida.etapa ?? "revision",
    aciertos: aciertos ?? null,
    total: total ?? null,
    campos_corregidos: campos.length > 0 ? campos : null,
    comentario: comentario || null,
    valor_final: valorFinal !== null && Object.keys(valorFinal).length > 0 ? valorFinal : null,
  }
}

function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const ka = Object.keys(a as object).sort()
  const kb = Object.keys(b as object).sort()
  if (ka.length !== kb.length || ka.some((k, i) => k !== kb[i])) return false
  return ka.every((k) => igual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

/**
 * Compara lo que propuso el agente con lo que quedó al final, campo a campo. Sin final, la propuesta no se usó:
 * «rechazada». Si coincide en todos los campos, «acierto»; si no, «corregida» con los campos que cambiaron y, en
 * `valorFinal`, cómo quedaron esos campos (GRL-1089). Se pasa tal cual a la medida de `registrarDecision`.
 */
export function compararPropuesta(
  propuesto: Record<string, unknown>,
  final: Record<string, unknown> | null,
  campos: readonly string[],
): { resultado: ResultadoPropuesta; camposCorregidos: string[]; valorFinal: Record<string, unknown> | null } {
  if (final === null) return { resultado: "rechazada", camposCorregidos: [], valorFinal: null }
  const camposCorregidos = campos.filter((c) => !igual(propuesto[c] ?? null, final[c] ?? null))
  if (camposCorregidos.length === 0) return { resultado: "acierto", camposCorregidos, valorFinal: null }
  const valorFinal = Object.fromEntries(camposCorregidos.map((c) => [c, final[c] ?? null]))
  return { resultado: "corregida", camposCorregidos, valorFinal }
}
