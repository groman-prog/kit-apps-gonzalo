/*
 * Reportes de usuarios (GRL-740; a la caja común en GRL-931, desde la versión de CSE).
 * Solo lógica pura; la lectura y el envío están en `consultas.ts`.
 *
 * Quien usa la app crea reportes de fallos o mejoras, ve los suyos con su
 * estado y habla con nosotros en el hilo. La respuesta, el «en curso» y el
 * cierre llegan desde Control Center, con el ok de Gonzalo.
 */

export type TipoReporte = "fallo" | "mejora"
export type EstadoReporte = "nuevo" | "en_curso" | "resuelto" | "denegado" | "cerrado"
export type AutorMensaje = "autor" | "admin"

export interface MensajeReporte {
  id: string
  de: AutorMensaje
  texto: string
  creado: string
}

export interface Reporte {
  id: string
  tipo: TipoReporte
  texto: string
  pantalla: string | null
  estado: EstadoReporte
  respuesta: string | null
  respondidoEn: string | null
  creado: string
  mensajes: MensajeReporte[]
}

export const LONGITUD_MAXIMA_TEXTO = 4000

export const ETIQUETA_TIPO: Record<TipoReporte, string> = {
  fallo: "Fallo",
  mejora: "Mejora",
}

/** Lo que ve quien hizo el reporte. */
export const ETIQUETA_ESTADO_REPORTE: Record<EstadoReporte, string> = {
  nuevo: "Recibido",
  en_curso: "En curso",
  resuelto: "Resuelto",
  denegado: "No se va a hacer",
  cerrado: "Cerrado",
}

/** Frase que acompaña a la respuesta oficial. */
export const FRASE_RESPUESTA: Partial<Record<EstadoReporte, string>> = {
  resuelto: "Tu reporte se ha resuelto",
  denegado: "Tu reporte no se va a hacer",
}

/** Sigue abierto mientras no tenga respuesta oficial ni esté cerrado. */
export function estaAbierto(estado: EstadoReporte): boolean {
  return estado === "nuevo" || estado === "en_curso"
}

/** Devuelve el error que se enseña bajo el campo, o `null` si el texto vale. */
export function validarTextoReporte(texto: string): string | null {
  const limpio = texto.trim()
  if (limpio.length === 0) return "Escribe qué ha pasado o qué mejorarías."
  if (limpio.length > LONGITUD_MAXIMA_TEXTO) {
    return `El texto puede tener como mucho ${LONGITUD_MAXIMA_TEXTO} caracteres.`
  }
  return null
}

/** Devuelve el error del mensaje del hilo, o `null` si vale. */
export function validarMensaje(texto: string): string | null {
  const limpio = texto.trim()
  if (limpio.length === 0) return "Escribe el mensaje."
  if (limpio.length > LONGITUD_MAXIMA_TEXTO) {
    return `El mensaje puede tener como mucho ${LONGITUD_MAXIMA_TEXTO} caracteres.`
  }
  return null
}

/** Aviso bajo el formulario: qué se guarda y qué no se debe escribir. `datos` = lo propio de la app («datos de huéspedes»). */
export function avisoPrivacidad(pantalla: string, datos = "datos de otras personas"): string {
  return `Se guarda la pantalla en la que estás (${pantalla}) y el navegador. No pongas contraseñas ni ${datos}.`
}

/** Pantalla desde la que se reporta: solo la ruta, sin parámetros (pueden llevar datos). */
export function pantallaDeRuta(ruta: string): string {
  const sinParametros = ruta.split(/[?#]/)[0] ?? ""
  const limpia = sinParametros.trim() || "/"
  return limpia.slice(0, 300)
}

/** Navegador recortado al largo que guarda la base. */
export function navegadorRecortado(userAgent: string | undefined | null): string | null {
  const texto = (userAgent ?? "").trim()
  return texto ? texto.slice(0, 500) : null
}

/** Lo más reciente entre el alta, la respuesta oficial y el último mensaje del hilo. */
export function ultimaActividad(reporte: Reporte): string {
  let ultima = reporte.creado
  const fechas = [reporte.respondidoEn, ...reporte.mensajes.map((m) => m.creado)]
  for (const fecha of fechas) {
    if (fecha && new Date(fecha).getTime() > new Date(ultima).getTime()) ultima = fecha
  }
  return ultima
}

/** Los abiertos primero; dentro de cada grupo, lo que se ha movido más reciente arriba. */
export function ordenarReportes(reportes: Reporte[]): Reporte[] {
  return [...reportes].sort((a, b) => {
    const abiertoA = estaAbierto(a.estado)
    const abiertoB = estaAbierto(b.estado)
    if (abiertoA !== abiertoB) return abiertoA ? -1 : 1
    return new Date(ultimaActividad(b)).getTime() - new Date(ultimaActividad(a)).getTime()
  })
}

export type EntradaHilo =
  | { clase: "reporte"; texto: string; fecha: string }
  | { clase: "respuesta"; texto: string; fecha: string; frase: string }
  | { clase: "mensaje"; de: AutorMensaje; texto: string; fecha: string; id: string }

/**
 * Hilo completo en orden: el reporte, la respuesta oficial (si la hay) y los
 * mensajes, cada uno en su momento.
 */
export function hiloDeReporte(reporte: Reporte): EntradaHilo[] {
  const entradas: EntradaHilo[] = [
    { clase: "reporte", texto: reporte.texto, fecha: reporte.creado },
  ]
  if (reporte.respuesta && reporte.respondidoEn) {
    entradas.push({
      clase: "respuesta",
      texto: reporte.respuesta,
      fecha: reporte.respondidoEn,
      frase: FRASE_RESPUESTA[reporte.estado] ?? "Respuesta",
    })
  }
  for (const m of reporte.mensajes) {
    entradas.push({ clase: "mensaje", de: m.de, texto: m.texto, fecha: m.creado, id: m.id })
  }
  // El reporte va siempre primero; el resto, por fecha (estable si coinciden).
  const [primero, ...resto] = entradas
  const ordenado = resto
    .map((e, i) => ({ e, i }))
    .sort((a, b) => new Date(a.e.fecha).getTime() - new Date(b.e.fecha).getTime() || a.i - b.i)
    .map(({ e }) => e)
  return [primero!, ...ordenado]
}

/** Hay algo nuestro que la persona aún no ha contestado: la respuesta o un mensaje nuestro al final. */
export function tieneNovedad(reporte: Reporte): boolean {
  const hilo = hiloDeReporte(reporte)
  const ultima = hilo[hilo.length - 1]!
  return ultima.clase === "respuesta" || (ultima.clase === "mensaje" && ultima.de === "admin")
}

/** Cuántos reportes tienen algo nuestro sin contestar (para el aviso del menú). */
export function contarNovedades(reportes: Reporte[]): number {
  return reportes.filter(tieneNovedad).length
}

/** Texto para el lector de pantalla del aviso del menú. */
export function textoNovedadesMenu(cantidad: number): string {
  if (cantidad <= 0) return ""
  return cantidad === 1 ? "1 respuesta nueva" : `${cantidad} respuestas nuevas`
}

/** Traduce los errores de las funciones de la base a un texto para la persona. */
export function mensajeErrorReporte(error: unknown, porDefecto: string): string {
  const texto =
    error && typeof error === "object" && "message" in error
      ? String((error as { message: unknown }).message ?? "")
      : ""
  // Los avisos propios de la base ya vienen en español y terminan en punto.
  if (/^[A-ZÁÉÍÓÚÑ¿][^\n]*\.$/.test(texto) && !/[a-z_]+\(/.test(texto)) return texto
  return porDefecto
}

export interface FilaReporteBd {
  id: string
  tipo: string
  texto: string
  pantalla: string | null
  estado: string
  respuesta: string | null
  respondido_en: string | null
  creado: string
}

export interface FilaMensajeBd {
  id: string
  reporte_id: string
  de: string
  texto: string
  creado: string
}

const ESTADOS: readonly EstadoReporte[] = ["nuevo", "en_curso", "resuelto", "denegado", "cerrado"]

/** Junta las filas de la base en reportes con su hilo, ordenados. */
export function aReportes(filas: FilaReporteBd[], mensajes: FilaMensajeBd[]): Reporte[] {
  const porReporte = new Map<string, MensajeReporte[]>()
  for (const m of mensajes) {
    const lista = porReporte.get(m.reporte_id) ?? []
    lista.push({
      id: m.id,
      de: m.de === "admin" ? "admin" : "autor",
      texto: m.texto,
      creado: m.creado,
    })
    porReporte.set(m.reporte_id, lista)
  }
  return ordenarReportes(
    filas.map((f) => ({
      id: f.id,
      tipo: f.tipo === "mejora" ? "mejora" : "fallo",
      texto: f.texto,
      pantalla: f.pantalla,
      estado: (ESTADOS as readonly string[]).includes(f.estado)
        ? (f.estado as EstadoReporte)
        : "nuevo",
      respuesta: f.respuesta,
      respondidoEn: f.respondido_en,
      creado: f.creado,
      mensajes: (porReporte.get(f.id) ?? []).sort(
        (a, b) => new Date(a.creado).getTime() - new Date(b.creado).getTime(),
      ),
    })),
  )
}
