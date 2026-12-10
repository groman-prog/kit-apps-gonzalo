// Manejador común de la ruta de la copia nocturna (GRL-832). Cada app lo monta en `/api/public/copia-diaria`
// (la herramienta de tareas programadas de Lovable solo llama a rutas de ahí) con sus propias dependencias.
import type { ResultadoTanda } from "./copia.js"
import { decidirIntento, trasFallo, ESTADO_INICIAL, type EstadoReintentos } from "./reintentos.js"

const CAB = { "Content-Type": "application/json", "Cache-Control": "no-store" }

export interface DependenciasRuta {
  /** `authenticateCronRequest`: devuelve una respuesta de rechazo o null si el secreto es correcto. */
  autenticar: (r: Request) => Promise<Response | null>
  /** ¿La copia de hoy ya está completa? Entonces la llamada no hace nada. */
  yaHecha: () => Promise<boolean>
  /** Estado de los reintentos de hoy (sin fila, el inicial). */
  leerReintentos?: () => Promise<EstadoReintentos>
  guardarReintentos?: (e: EstadoReintentos) => Promise<void>
  tanda: () => Promise<ResultadoTanda>
  ahora?: () => Date
}

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: CAB })

export async function manejarCopiaDiaria(r: Request, d: DependenciasRuta): Promise<Response> {
  if (r.method !== "POST") return new Response("Método no permitido", { status: 405 })
  const rechazo = await d.autenticar(r)
  if (rechazo) return rechazo
  const ahora = (d.ahora ?? (() => new Date()))()
  let estado = ESTADO_INICIAL
  try {
    if (await d.yaHecha()) return responder({ ok: true, ya_hecha: true })
    if (d.leerReintentos) estado = await d.leerReintentos()
    const decision = decidirIntento(estado, ahora)
    if (!decision.intentar) return responder({ ok: true, ...decision })
    const t = await d.tanda()
    if (estado.fallos > 0 && d.guardarReintentos) await d.guardarReintentos(ESTADO_INICIAL)
    return responder(t.completa ? { ok: true, resumen: t.resumen } : { ok: true, sigue: true, ...t })
  } catch (e) {
    // El mensaje no lleva claves: los errores de Scaleway solo traen el código HTTP y el de error.
    const mensaje = e instanceof Error ? e.message.slice(0, 300) : "Error interno"
    console.error("[copia-diaria] fallo:", mensaje)
    if (d.guardarReintentos) {
      try {
        await d.guardarReintentos(trasFallo(estado, ahora, mensaje))
      } catch {
        // Si ni siquiera se puede apuntar el fallo, la tanda siguiente lo intentará sin esperar.
      }
    }
    return responder({ ok: false, error: mensaje }, 500)
  }
}
