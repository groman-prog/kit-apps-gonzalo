// Fallos de la app (GRL-828; al kit en GRL-929): lo que le falla a un usuario se apunta solo en la base de la app
// (tabla «fallo», función «apuntar_fallo») y Control Center lo cuenta y avisa.
// Aquí, la parte sin red ni base, para probarla con vitest. La usan las cuatro apps desde el kit.
// La limpieza de datos personales (correos, documentos, nombres entre comillas…) la hace la base
// al guardar: aquí solo se saca el mensaje, se corta y se evita mandar lo mismo dos veces.

/** Cuántos fallos distintos se mandan, como mucho, por cada vez que se abre la app. */
export const MAX_FALLOS_POR_CARGA = 10

/** Largo máximo del mensaje que se manda (la base lo deja en 300 tras limpiarlo). */
export const LARGO_MENSAJE = 1000

/** El mensaje técnico de un error, en una línea: «TypeError: x is undefined». Nunca la pila. */
export function mensajeDeFallo(error: unknown): string {
  let texto: string
  if (typeof Response !== "undefined" && error instanceof Response) {
    texto = `Respuesta ${error.status}`
  } else if (error instanceof Error) {
    texto = `${error.name || "Error"}: ${error.message}`
  } else if (typeof error === "string") {
    texto = error
  } else {
    const { message } = (error ?? {}) as { message?: unknown }
    texto = typeof message === "string" ? message : ""
  }
  const linea = (texto.split("\n")[0] ?? "").trim()
  return (linea || "Error sin mensaje").slice(0, LARGO_MENSAJE)
}

/** Ruido del navegador que no es un fallo de la app. */
export function debeIgnorarse(mensaje: string): boolean {
  return (
    /^(Error: )?Script error\.?$/i.test(mensaje) ||
    /ResizeObserver loop/i.test(mensaje) ||
    /^AbortError\b/.test(mensaje)
  )
}

export type Apuntador = {
  /** true si el fallo se manda; false si es ruido, ya se mandó o se ha llegado al tope. */
  apuntar(error: unknown, ruta: string): boolean
}

/**
 * Manda cada fallo distinto (mensaje y pantalla) una sola vez por carga, hasta el tope.
 * Si mandarlo falla, no pasa nada: nunca se rompe la pantalla por apuntar un fallo.
 */
export function crearApuntador(
  enviar: (mensaje: string, ruta: string) => Promise<void>,
  maximo: number = MAX_FALLOS_POR_CARGA,
): Apuntador {
  const vistos = new Set<string>()
  return {
    apuntar(error, ruta) {
      const mensaje = mensajeDeFallo(error)
      if (debeIgnorarse(mensaje)) return false
      const clave = `${mensaje}|${ruta}`
      if (vistos.has(clave) || vistos.size >= maximo) return false
      vistos.add(clave)
      try {
        enviar(mensaje, ruta).catch(() => undefined)
      } catch {
        // nada: apuntar un fallo nunca rompe nada
      }
      return true
    },
  }
}

/**
 * ¿La respuesta del servidor es un fallo que hay que apuntar? Las de 500 en adelante, salvo las
 * de las funciones de servidor (cabecera x-tss-serialized): esas las recibe la pantalla, que las
 * enseña al usuario o, si no las espera, las apunta ella.
 */
export function esFalloDeServidor(estado: number, cabeceras: Headers): boolean {
  return estado >= 500 && cabeceras.get("x-tss-serialized") === null
}

/** Deja terminar una tarea después de responder (waitUntil del servidor) sin hacer esperar a nadie. */
export function sinHacerEsperar(ctx: unknown, tarea: Promise<unknown>): void {
  const contexto = ctx as { waitUntil?: (p: Promise<unknown>) => void } | null | undefined
  const segura = tarea.catch(() => undefined)
  if (contexto && typeof contexto.waitUntil === "function") {
    try {
      contexto.waitUntil(segura)
    } catch {
      // nada
    }
  }
}
