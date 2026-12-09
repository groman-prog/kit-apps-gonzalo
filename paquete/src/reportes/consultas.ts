// Lectura y envío de reportes (GRL-740; a la caja común en GRL-931). La app le pasa su cliente de Supabase:
// `export const reportes = crearConsultasReportes(supabase)`. Las tablas tienen RLS: cada persona solo lee sus
// reportes y su hilo, y solo escribe con las funciones `crear_reporte` y `escribir_mensaje_reporte` (SQL del molde,
// `plantillas/molde/supabase/migrations`). No depende de React Query: la app lo envuelve si lo usa.
import { aReportes, type FilaMensajeBd, type FilaReporteBd, type Reporte, type TipoReporte } from "./logica.js"

type Respuesta<T> = PromiseLike<{ data: T | null; error: unknown }>

type Consulta<T> = {
  order: (columna: string, opciones: { ascending: boolean }) => { limit: (n: number) => Respuesta<T[]> }
}

/** Lo que el kit necesita del cliente de Supabase de la app (las tablas aún no están en los tipos de Lovable). */
export type ClienteReportes = {
  from: (tabla: string) => { select: (columnas: string) => Consulta<unknown> }
  rpc: (funcion: string, argumentos?: Record<string, unknown>) => Respuesta<unknown>
}

export interface NuevoReporte {
  tipo: TipoReporte
  texto: string
  pantalla: string
  navegador: string | null
}

/** Clave para React Query y para el tiempo real: la misma en todas las apps. */
export const CLAVE_REPORTES = ["reportes", "mios"] as const

export function crearConsultasReportes(cliente: ClienteReportes) {
  async function leerMisReportes(): Promise<Reporte[]> {
    const [reportes, mensajes] = await Promise.all([
      cliente
        .from("reporte")
        .select("id, tipo, texto, pantalla, estado, respuesta, respondido_en, creado")
        .order("creado", { ascending: false })
        .limit(200),
      cliente
        .from("reporte_mensaje")
        .select("id, reporte_id, de, texto, creado")
        .order("creado", { ascending: true })
        .limit(2000),
    ])
    if (reportes.error || mensajes.error) throw new Error("No se han podido leer tus reportes.")
    return aReportes((reportes.data ?? []) as FilaReporteBd[], (mensajes.data ?? []) as FilaMensajeBd[])
  }

  async function crearReporte(nuevo: NuevoReporte): Promise<string> {
    const { data, error } = await cliente.rpc("crear_reporte", {
      _tipo: nuevo.tipo,
      _texto: nuevo.texto,
      _pantalla: nuevo.pantalla,
      _navegador: nuevo.navegador,
    })
    if (error) throw error
    return data as string
  }

  async function escribirMensaje(reporteId: string, texto: string): Promise<void> {
    const { error } = await cliente.rpc("escribir_mensaje_reporte", { _reporte_id: reporteId, _texto: texto })
    if (error) throw error
  }

  // La base guarda como mucho una entrada cada 30 minutos; aquí, una vez por carga de la página.
  // Si falla, no pasa nada: no se le enseña a la persona.
  let entradaApuntada = false
  function apuntarEntrada(): void {
    if (entradaApuntada) return
    entradaApuntada = true
    void Promise.resolve(cliente.rpc("registrar_entrada")).then(undefined, () => undefined)
  }

  return { leerMisReportes, crearReporte, escribirMensaje, apuntarEntrada }
}

export type ConsultasReportes = ReturnType<typeof crearConsultasReportes>
