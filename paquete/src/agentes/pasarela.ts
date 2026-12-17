// Llamada a la pasarela de IA de Lovable (GRL-950), desde la del agente de la gestoría de Terrats (GRL-613).
// Solo en el servidor: la app pasa su LOVABLE_API_KEY y esta nunca llega al navegador. El modelo contesta llamando a
// una herramienta (salida estructurada); aquí se leen sus argumentos como JSON. No se validan: eso lo hace el agente.

/** Punto de conexión de la pasarela de IA de Lovable (compatible con la API de chat de OpenAI). */
export const PASARELA = "https://ai.gateway.lovable.dev/v1/chat/completions"

export type Herramienta = {
  type: "function"
  function: { name: string; description: string; parameters: unknown }
}

/**
 * Una parte del mensaje al modelo (GRL-1021): texto, un PDF o una imagen. Así un agente puede leer un documento
 * entero, también escaneado, sin que la app llame a la IA a mano. Se crean con `parteTexto` y `parteArchivo`.
 */
export type ParteMensaje =
  | { type: "text"; text: string }
  | { type: "file"; file: { filename: string; file_data: string } }
  | { type: "image_url"; image_url: { url: string } }

/** Tipos de archivo que se pueden mandar a la IA como adjunto. */
export const TIPOS_ADJUNTO = ["application/pdf", "image/jpeg", "image/png"] as const

export function parteTexto(texto: string): ParteMensaje {
  return { type: "text", text: texto }
}

/** Un PDF va como «file» y una imagen como «image_url», los dos en base64. Otro tipo lanza un error. */
export function parteArchivo(p: { nombre: string; mime: string; base64: string }): ParteMensaje {
  if (!(TIPOS_ADJUNTO as readonly string[]).includes(p.mime))
    throw new Error(`Este tipo de archivo no se puede mandar a la IA: ${p.mime}.`)
  const url = `data:${p.mime};base64,${p.base64}`
  return p.mime === "application/pdf"
    ? { type: "file", file: { filename: p.nombre, file_data: url } }
    : { type: "image_url", image_url: { url } }
}

export type MotivoPasarela = "sin_clave" | "tiempo" | "saturada" | "sin_saldo" | "error" | "formato"

/** Error de la pasarela con un mensaje en español que se puede enseñar tal cual. */
export class ErrorPasarela extends Error {
  readonly motivo: MotivoPasarela
  readonly estado: number | null
  constructor(motivo: MotivoPasarela, mensaje: string, estado: number | null = null) {
    super(mensaje)
    this.name = "ErrorPasarela"
    this.motivo = motivo
    this.estado = estado
  }
}

export type RespuestaPasarela = {
  datos: unknown
  /** El modelo que ha contestado según la pasarela (o el pedido, si no lo dice). */
  modelo: string
  /** Tokens que informa la pasarela, para el coste estimado. */
  uso: { entrada: number | null; salida: number | null }
}

type Cuerpo = {
  model?: string
  choices?: {
    message?: {
      content?: string | null
      tool_calls?: { function?: { name?: string; arguments?: string } }[]
    }
  }[]
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

export async function llamarPasarela(p: {
  clave: string | undefined
  modelo: string
  sistema: string
  /** El texto del mensaje o, para mandar archivos, sus partes (`parteTexto`, `parteArchivo`). */
  mensaje: string | readonly ParteMensaje[]
  herramienta: Herramienta
  tiempoMs: number
  buscar?: typeof fetch
}): Promise<RespuestaPasarela> {
  if (!p.clave)
    throw new ErrorPasarela(
      "sin_clave",
      "La IA no está configurada en este entorno (falta LOVABLE_API_KEY). Se puede seguir sin ella.",
    )
  const buscar = p.buscar ?? fetch
  let r: Response
  try {
    r = await buscar(PASARELA, {
      method: "POST",
      headers: { Authorization: `Bearer ${p.clave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: p.modelo,
        messages: [
          { role: "system", content: p.sistema },
          { role: "user", content: p.mensaje },
        ],
        tools: [p.herramienta],
        tool_choice: { type: "function", function: { name: p.herramienta.function.name } },
      }),
      signal: AbortSignal.timeout(p.tiempoMs),
    })
  } catch {
    throw new ErrorPasarela("tiempo", "La IA no ha contestado a tiempo. Inténtalo de nuevo o sigue sin ella.")
  }
  if (r.status === 429)
    throw new ErrorPasarela(
      "saturada",
      "La IA está recibiendo demasiadas peticiones. Espera un momento y repite.",
      429,
    )
  if (r.status === 402)
    throw new ErrorPasarela("sin_saldo", "Se han acabado los créditos de IA del espacio de Lovable.", 402)
  if (!r.ok) {
    // GRL-1097: el motivo que da la pasarela (por ejemplo, que el modelo no admite herramientas) queda en el rastro.
    const detalle = await detalleDeError(r)
    throw new ErrorPasarela(
      "error",
      `La IA ha devuelto un error (${r.status})${detalle ? `: ${detalle}` : ""}. Se puede seguir sin ella.`,
      r.status,
    )
  }
  let cuerpo: Cuerpo
  try {
    cuerpo = (await r.json()) as Cuerpo
  } catch {
    throw new ErrorPasarela("formato", "La IA ha contestado con un formato que no se esperaba.", r.status)
  }
  const mensaje = cuerpo.choices?.[0]?.message
  const llamada = mensaje?.tool_calls?.find((t) => t.function?.name === p.herramienta.function.name)
  const textoRespuesta = llamada?.function?.arguments ?? mensaje?.content ?? ""
  let datos: unknown
  try {
    datos = JSON.parse(textoRespuesta.replace(/^```(?:json)?\s*|\s*```$/g, ""))
  } catch {
    throw new ErrorPasarela("formato", "La IA ha contestado con un formato que no se esperaba.", r.status)
  }
  return {
    datos,
    modelo: cuerpo.model ?? p.modelo,
    uso: { entrada: cuerpo.usage?.prompt_tokens ?? null, salida: cuerpo.usage?.completion_tokens ?? null },
  }
}

/** El mensaje de error de la pasarela, corto y en una línea. Vacío si no se puede leer. */
export async function detalleDeError(r: Response): Promise<string> {
  let texto: string
  try {
    texto = await r.text()
  } catch {
    return ""
  }
  let mensaje = texto
  try {
    const j = JSON.parse(texto) as { error?: { message?: unknown } | string; message?: unknown }
    const m = typeof j.error === "string" ? j.error : (j.error?.message ?? j.message)
    if (typeof m === "string") mensaje = m
  } catch {
    // No es JSON: vale el texto tal cual.
  }
  return mensaje.replace(/\s+/g, " ").trim().slice(0, 300).replace(/[.\s]+$/, "")
}
