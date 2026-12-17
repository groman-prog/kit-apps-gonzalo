// Ejecutar un agente de IA y dejar su rastro (GRL-950). Solo en el servidor de la app, con su cliente de servicio: las
// tablas agente_config, agente_ejecucion y agente_decision (SQL del molde, 20261209000106_agentes.sql) solo las
// escribe el servidor. El agente lo define la app (texto base, formato de salida y comprobaciones); Control Center
// manda el interruptor, el modelo, las instrucciones, la autonomía y los topes, que la app guarda en agente_config.

import { ErrorPasarela, llamarPasarela, type Herramienta, type ParteMensaje } from "./pasarela.js"
import {
  columnasDeMedida,
  componerSistema,
  configEfectiva,
  errorDeExito,
  costeMicros,
  leerConfig,
  mensajeDeError,
  mensajeDeParada,
  puedeEjecutar,
  type Autonomia,
  type Exito,
  type Medida,
  type MotivoParada,
  type PorDefecto,
} from "./logica.js"
import { TIPOS, type ClaveTipo } from "./tipos.js"

/** Quién ha lanzado la ejecución: una persona desde una pantalla, una tarea programada o una prueba desde CC. */
export type Origen = "persona" | "tarea" | "prueba"

/** Quién ha decidido qué hacer con lo que propuso el agente. */
export type Quien = { tipo: "persona"; usuarioId: string } | { tipo: "agente" }

export type DefinicionAgente<E, S> = {
  /** Única en la app, la misma que la fila de agente_config (minúsculas, números y guiones). */
  clave: string
  tipo: ClaveTipo
  nombre: string
  queHace: string
  /** Texto de sistema del agente. Las instrucciones de Control Center van debajo, nunca en su lugar. */
  base: string
  herramienta: Herramienta
  /** El mensaje con los datos. Para que lea un PDF o una imagen, devuelve partes (`parteTexto`, `parteArchivo`). */
  mensaje: (entrada: E) => string | readonly ParteMensaje[]
  /** Comprueba la respuesta del modelo y devuelve la salida. Si no vale, lanza un Error con un mensaje en español. */
  validar: (datos: unknown, entrada: E) => S
  /** Qué se guarda en el rastro. Por defecto, la entrada y la salida tal cual: quita aquí los datos personales. */
  rastro?: { entrada?: (entrada: E) => unknown; salida?: (salida: S, respuesta: unknown) => unknown }
  /**
   * Qué es un acierto y qué campos de la propuesta puede corregir una persona (GRL-1012). Lo que dice
   * `queEsUnAcierto` va también en la fila de agente_config (que_es_acierto) y se lee en Control Center.
   */
  exito: Exito
  /** Las autonomías que soporta el código de este agente. Control Center solo puede elegir entre estas. */
  autonomias: readonly Autonomia[]
  porDefecto: PorDefecto
}

const CLAVE_VALIDA = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Comprueba la definición al cargar el módulo: un error aquí es un error de programación, no de la IA. */
export function definirAgente<E, S>(d: DefinicionAgente<E, S>): DefinicionAgente<E, S> {
  if (!CLAVE_VALIDA.test(d.clave) || d.clave.length > 60) throw new Error(`Clave de agente no válida: ${d.clave}`)
  if (!(d.tipo in TIPOS)) throw new Error(`Tipo de agente desconocido: ${String(d.tipo)}`)
  if (d.autonomias.length === 0 || !d.autonomias.includes(d.porDefecto.autonomia))
    throw new Error(`La autonomía por defecto de ${d.clave} no está entre las que soporta.`)
  const exito = errorDeExito(d.exito)
  if (exito) throw new Error(`Éxito del agente ${d.clave} no válido: ${exito}.`)
  return d
}

type Respuesta<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>

/** Lo que el kit usa del cliente de Supabase de la app (el de servicio). La app pasa el suyo con un cast. */
export type ClienteAgentes = {
  from(tabla: string): {
    select(columnas: string): { eq(columna: string, valor: string): { maybeSingle(): Respuesta<unknown> } }
    insert(fila: Record<string, unknown>): { select(columnas: string): { single(): Respuesta<{ id: string }> } }
  }
  rpc(funcion: string, args: Record<string, unknown>): Respuesta<unknown>
}

export type Resultado<S> =
  | { estado: "ok"; salida: S; autonomia: Autonomia; modelo: string; ejecucionId: string | null }
  | { estado: "parada"; motivo: MotivoParada; mensaje: string; ejecucionId: string | null }
  | { estado: "fallo" | "no_valida"; mensaje: string; ejecucionId: string | null }

const COLUMNAS_CONFIG =
  "clave, activo, modelo, instrucciones, version, autonomia, tope_gasto_dia_micros, tope_tiempo_ms, precio_entrada_micros_millon, precio_salida_micros_millon"

export function crearAgentes(opciones: {
  admin: ClienteAgentes
  /** La LOVABLE_API_KEY de la app, leída en el servidor en el momento de llamar. */
  clavePasarela: () => string | undefined
  buscar?: typeof fetch
  ahora?: () => number
}) {
  const { admin } = opciones
  const ahora = opciones.ahora ?? Date.now

  async function apuntar(fila: Record<string, unknown>): Promise<string | null> {
    const { data, error } = await admin.from("agente_ejecucion").insert(fila).select("id").single()
    if (error || !data) {
      console.warn(`[agentes] sin rastro de la ejecución de ${String(fila["agente"])}: ${error?.message ?? "sin id"}`)
      return null
    }
    return data.id
  }

  async function ejecutar<E, S>(
    def: DefinicionAgente<E, S>,
    entrada: E,
    quien: { usuarioId?: string | null; origen?: Origen } = {},
  ): Promise<Resultado<S>> {
    const leida = await admin.from("agente_config").select(COLUMNAS_CONFIG).eq("clave", def.clave).maybeSingle()
    if (leida.error) console.warn(`[agentes] sin configuración de ${def.clave}: ${leida.error.message}`)
    const config = configEfectiva(leerConfig(leida.data), def.porDefecto, def.autonomias)

    let gastoHoy = 0
    if (config.activo && config.topeGastoDiaMicros !== null) {
      const g = await admin.rpc("agente_gasto_hoy", { _clave: def.clave })
      if (g.error) console.warn(`[agentes] sin el gasto de hoy de ${def.clave}: ${g.error.message}`)
      else gastoHoy = Number(g.data) || 0
    }

    const comun = {
      agente: def.clave,
      tipo: def.tipo,
      modelo: config.modelo,
      version: config.version,
      origen: quien.origen ?? (quien.usuarioId ? "persona" : "tarea"),
      entrada: def.rastro?.entrada ? def.rastro.entrada(entrada) : entrada,
      creado_por: quien.usuarioId ?? null,
    }

    const permiso = puedeEjecutar(config, gastoHoy)
    if (!permiso.ok) {
      const mensaje = mensajeDeParada(permiso.motivo, config.modelo)
      const ejecucionId = await apuntar({ ...comun, estado: "parada", salida: null, error: mensaje })
      return { estado: "parada", motivo: permiso.motivo, mensaje, ejecucionId }
    }

    const inicio = ahora()
    const duracion = () => Math.max(0, Math.round(ahora() - inicio))
    let respuesta: Awaited<ReturnType<typeof llamarPasarela>>
    try {
      respuesta = await llamarPasarela({
        clave: opciones.clavePasarela(),
        modelo: config.modelo,
        sistema: componerSistema({ base: def.base, instrucciones: config.instrucciones }),
        mensaje: def.mensaje(entrada),
        herramienta: def.herramienta,
        tiempoMs: config.tiempoMs,
        buscar: opciones.buscar,
      })
    } catch (e) {
      if (!(e instanceof ErrorPasarela)) console.error(`[agentes] ${def.clave}`, e)
      const mensaje = e instanceof ErrorPasarela ? e.message : "No se ha podido consultar a la IA."
      const ejecucionId = await apuntar({ ...comun, estado: "fallo", salida: null, error: mensaje, duracion_ms: duracion() })
      return { estado: "fallo", mensaje, ejecucionId }
    }

    const uso = {
      modelo: respuesta.modelo,
      tokens_entrada: respuesta.uso.entrada,
      tokens_salida: respuesta.uso.salida,
      coste_micros: costeMicros(respuesta.uso, config.precio),
      duracion_ms: duracion(),
    }
    let salida: S
    try {
      salida = def.validar(respuesta.datos, entrada)
    } catch (e) {
      const mensaje = mensajeDeError(e)
      const ejecucionId = await apuntar({ ...comun, ...uso, estado: "no_valida", salida: null, error: mensaje })
      return { estado: "no_valida", mensaje, ejecucionId }
    }
    const ejecucionId = await apuntar({
      ...comun,
      ...uso,
      estado: "ok",
      salida: def.rastro?.salida ? def.rastro.salida(salida, respuesta.datos) : salida,
      error: null,
    })
    return { estado: "ok", salida, autonomia: config.autonomia, modelo: respuesta.modelo, ejecucionId }
  }

  /**
   * Apunta qué se hizo con lo que propuso el agente y, con `medida` (GRL-1012), cómo salió: acierto, corregida o
   * rechazada, los campos corregidos y el comentario de quien lo revisó. Si no queda rastro, lanza: la decisión no se
   * pierde en silencio.
   */
  async function registrarDecision(
    ejecucionId: string,
    decision: unknown,
    quien: Quien,
    medida?: Medida,
  ): Promise<void> {
    const columnas = medida ? columnasDeMedida(medida) : {}
    const { error } = await admin
      .from("agente_decision")
      .insert({
        ejecucion_id: ejecucionId,
        decision,
        quien: quien.tipo,
        creado_por: quien.tipo === "persona" ? quien.usuarioId : null,
        ...columnas,
      })
      .select("id")
      .single()
    if (error)
      throw new Error(`No ha quedado el rastro de lo que se ha hecho con las propuestas de la IA: ${error.message}`)
  }

  return { ejecutar, registrarDecision }
}
