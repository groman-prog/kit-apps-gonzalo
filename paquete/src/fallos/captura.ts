// Captura de fallos (GRL-828; al kit en GRL-929). La app le pasa su cliente de Supabase y el kit hace el resto:
// - en la pantalla: los errores que rompen la página y los que nadie atrapa (solo con sesión, porque
//   apuntar_fallo solo la puede llamar quien ha entrado);
// - en el servidor: las respuestas de 500 en adelante, con el cliente de la clave de servicio.
// Nunca manda datos del usuario: solo el mensaje técnico y la ruta de la pantalla, que la base limpia antes de guardar.
import { crearApuntador, mensajeDeFallo } from "./logica.js"

/** Lo que el kit necesita del cliente de Supabase de la app (apuntar_fallo aún no está en los tipos de Lovable). */
export type ClienteFallos = {
  rpc: (funcion: string, argumentos: Record<string, unknown>) => PromiseLike<{ error: unknown }>
}

export type ClienteFallosPantalla = ClienteFallos & {
  auth: { getSession: () => PromiseLike<{ data: { session: unknown | null } }> }
}

type Ventana = Pick<Window, "addEventListener"> & { location: { pathname: string; origin: string } }

function ventana(): Ventana | undefined {
  return typeof window === "undefined" ? undefined : window
}

/** Captura de la pantalla. En la app: `export const { apuntarFalloPantalla, instalarCapturaFallos } = crearCapturaFallos(supabase)`. */
export function crearCapturaFallos(cliente: ClienteFallosPantalla, dondeEstoy: () => Ventana | undefined = ventana) {
  const apuntador = crearApuntador(async (mensaje, ruta) => {
    const { data } = await cliente.auth.getSession()
    if (!data.session) return
    await cliente.rpc("apuntar_fallo", { _origen: "pantalla", _mensaje: mensaje, _ruta: ruta })
  })
  let instalada = false

  /** Apunta un fallo de la pantalla en la que está el usuario. */
  function apuntarFalloPantalla(error: unknown): void {
    const w = dondeEstoy()
    if (!w) return
    apuntador.apuntar(error, w.location.pathname)
  }

  /** Escucha los errores que nadie atrapa. Se llama una vez, desde __root.tsx. */
  function instalarCapturaFallos(): void {
    const w = dondeEstoy()
    if (instalada || !w) return
    instalada = true
    w.addEventListener("error", (evento: ErrorEvent) => {
      // Los de extensiones del navegador o scripts de fuera no son de la app.
      if (evento.filename && !evento.filename.startsWith(w.location.origin)) return
      apuntarFalloPantalla(evento.error ?? evento.message)
    })
    w.addEventListener("unhandledrejection", (evento: PromiseRejectionEvent) => apuntarFalloPantalla(evento.reason))
  }

  return { apuntarFalloPantalla, instalarCapturaFallos }
}

/** Captura del servidor. En la app: `export const apuntarFalloServidor = crearApuntadorServidor(supabaseAdmin)`. */
export function crearApuntadorServidor(cliente: ClienteFallos) {
  return async function apuntarFalloServidor(request: Request, error: unknown): Promise<void> {
    try {
      const ruta = new URL(request.url).pathname
      await cliente.rpc("apuntar_fallo", { _origen: "servidor", _mensaje: mensajeDeFallo(error), _ruta: ruta })
    } catch {
      // nada: apuntar un fallo nunca rompe la respuesta
    }
  }
}
