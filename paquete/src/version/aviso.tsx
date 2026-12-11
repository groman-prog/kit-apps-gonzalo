// Aviso de versión nueva (GRL-556, GRL-1003). La app lo pone una vez en su marco (la parte con sesión):
//   <AvisoVersionNueva />
// Mira el HTML publicado al abrir, cada 5 minutos con la pestaña a la vista y al volver a ella. Si cambia, enseña
// un aviso fijo y discreto con «Recargar». Solo recarga sola si nadie ha tocado la app en 60 minutos y no hay nada a
// medias (para los ordenadores que se quedan encendidos con la sesión abierta).
import { useCallback, useEffect, useRef, useState } from "react"

import {
  CADA_CUANTO_MS,
  TEXTOS_VERSION,
  esTrozoQueNoCarga,
  hayVersionNueva,
  huellaVersion,
  INACTIVIDAD_PARA_RECARGAR_MS,
  puedeRecargarSola,
  tocaComprobar,
  tocaRecargarPorInactividad,
} from "./logica.js"

export type LeerHtml = (direccion: string) => Promise<string>

/** Pide el HTML publicado sin caché. */
export const leerHtmlPublicado: LeerHtml = async (direccion) => {
  const respuesta = await fetch(direccion, { cache: "no-store", credentials: "same-origin", headers: { Accept: "text/html" } })
  if (!respuesta.ok) throw new Error(`Respuesta ${respuesta.status}`)
  return respuesta.text()
}

export type OpcionesVersionNueva = {
  /** Página que se pide para leer la versión. Por defecto, la portada. */
  direccion?: string
  /** Cada cuánto se mira con la pestaña a la vista. Por defecto, 5 minutos. */
  cadaMs?: number
  /** Para las pruebas. */
  leer?: LeerHtml
}

/** `true` cuando el servidor ya sirve una versión distinta de la que tiene abierta el navegador. */
export function useVersionNueva({ direccion = "/", cadaMs = CADA_CUANTO_MS, leer = leerHtmlPublicado }: OpcionesVersionNueva = {}): boolean {
  const [hayNueva, setHayNueva] = useState(false)
  // undefined: aún no se sabe qué versión se cargó. null: no tiene huella (desarrollo), nunca avisa.
  const cargada = useRef<string | null | undefined>(undefined)
  const ultima = useRef<number | null>(null)
  const enCurso = useRef(false)

  const comprobar = useCallback(async () => {
    if (enCurso.current) return
    enCurso.current = true
    ultima.current = Date.now()
    try {
      const huella = huellaVersion(await leer(direccion))
      if (cargada.current === undefined) cargada.current = huella
      else if (hayVersionNueva(cargada.current, huella)) setHayNueva(true)
    } catch {
      // Sin conexión o el servidor no contesta: se intentará la próxima vez, sin avisar de nada.
    } finally {
      enCurso.current = false
    }
  }, [direccion, leer])

  useEffect(() => {
    if (hayNueva) return
    if (cargada.current === undefined) void comprobar()
    const reloj = window.setInterval(() => {
      if (document.visibilityState === "visible") void comprobar()
    }, cadaMs)
    const alVolver = () => {
      if (document.visibilityState === "visible" && tocaComprobar(ultima.current, Date.now())) void comprobar()
    }
    document.addEventListener("visibilitychange", alVolver)
    return () => {
      window.clearInterval(reloj)
      document.removeEventListener("visibilitychange", alVolver)
    }
  }, [cadaMs, comprobar, hayNueva])

  return hayNueva
}

const recargarPagina = () => window.location.reload()

const ACTIVIDAD = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const

/**
 * Si hay algo a medias en la pantalla: un formulario que avisa al cerrar (`beforeunload`, como el del kit), un
 * diálogo abierto o el cursor dentro de un campo. Ante la duda, sí.
 */
export function hayTrabajoAMediasEnPantalla(doc: Document = document): boolean {
  try {
    const salir = new Event("beforeunload", { cancelable: true })
    doc.defaultView?.dispatchEvent(salir)
    if (salir.defaultPrevented) return true
    if (doc.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]')) return true
    const activo = doc.activeElement as HTMLElement | null
    if (activo && (activo.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(activo.tagName))) return true
    return false
  } catch {
    return true
  }
}

/**
 * Con versión nueva, recarga sola cuando nadie ha tocado la app en `inactividadMs` y no hay trabajo a medias.
 * `inactividadMs = null` lo apaga.
 */
export function useRecargaPorInactividad(
  hayNueva: boolean,
  {
    inactividadMs = INACTIVIDAD_PARA_RECARGAR_MS,
    hayTrabajoAMedias = hayTrabajoAMediasEnPantalla,
    recargar = recargarPagina,
  }: { inactividadMs?: number | null; hayTrabajoAMedias?: () => boolean; recargar?: () => void } = {},
): void {
  const ultimaActividad = useRef(Date.now())
  const funciones = useRef({ hayTrabajoAMedias, recargar })
  useEffect(() => {
    funciones.current = { hayTrabajoAMedias, recargar }
  })

  useEffect(() => {
    const apuntar = () => {
      ultimaActividad.current = Date.now()
    }
    for (const evento of ACTIVIDAD) window.addEventListener(evento, apuntar, { passive: true, capture: true })
    return () => {
      for (const evento of ACTIVIDAD) window.removeEventListener(evento, apuntar, { capture: true })
    }
  }, [])

  useEffect(() => {
    if (!hayNueva || inactividadMs === null) return
    const mirar = () => {
      const ahora = Date.now()
      if (ahora - ultimaActividad.current < inactividadMs) return
      const { hayTrabajoAMedias: aMedias, recargar: recargarAhora } = funciones.current
      if (tocaRecargarPorInactividad({ hayNueva, ultimaActividad: ultimaActividad.current, ahora, hayTrabajoAMedias: aMedias(), minimo: inactividadMs }))
        recargarAhora()
    }
    const reloj = window.setInterval(mirar, 60 * 1000)
    return () => window.clearInterval(reloj)
  }, [hayNueva, inactividadMs])
}

const IconoRecargar = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    className="size-4 shrink-0"
  >
    {/* Trazo de «refresh-cw» de Lucide (licencia ISC). */}
    <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
    <path d="M8 16H3v5" />
  </svg>
)

export type PropsAvisoVersionNueva = OpcionesVersionNueva & {
  className?: string
  /** Solo para pruebas y capturas: enseña el aviso sin mirar el servidor. */
  forzar?: boolean
  /** Por defecto, recarga la página. */
  alRecargar?: () => void
  /** Con versión nueva y sin nada a medias, recarga sola tras este tiempo sin que nadie toque la app. Por defecto, 60 minutos; `null` lo apaga. */
  recargarTrasInactividadMs?: number | null
  /** Por defecto, `hayTrabajoAMediasEnPantalla`. La app puede pasar la suya. */
  hayTrabajoAMedias?: () => boolean
}

/** Aviso fijo abajo a la derecha (abajo a lo ancho en el móvil). No tapa el trabajo ni se va solo. */
export function AvisoVersionNueva({
  className = "",
  forzar = false,
  alRecargar,
  recargarTrasInactividadMs = INACTIVIDAD_PARA_RECARGAR_MS,
  hayTrabajoAMedias,
  ...opciones
}: PropsAvisoVersionNueva) {
  const hayNueva = useVersionNueva(opciones)
  useRecargaPorInactividad(hayNueva, { inactividadMs: recargarTrasInactividadMs, hayTrabajoAMedias, recargar: alRecargar })
  if (!hayNueva && !forzar) return null
  return (
    <div
      role="status"
      aria-live="polite"
      data-kit="version-nueva"
      className={`fixed inset-x-3 bottom-3 z-50 flex items-center gap-3 rounded-md border border-border bg-background p-3 text-sm text-foreground sm:inset-x-auto sm:right-4 sm:bottom-4 sm:max-w-sm ${className}`}
    >
      <IconoRecargar />
      <span className="min-w-0 flex-1">{TEXTOS_VERSION.aviso}</span>
      <button
        type="button"
        onClick={alRecargar ?? recargarPagina}
        className="inline-flex h-8 shrink-0 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-sm:h-11"
      >
        {TEXTOS_VERSION.recargar}
      </button>
    </div>
  )
}

const CLAVE_RECARGA = "kit-version-recarga"

type VentanaRecarga = Pick<Window, "addEventListener"> & {
  location: { reload: () => void }
  sessionStorage: Pick<Storage, "getItem" | "setItem">
}

function ventana(): VentanaRecarga | undefined {
  return typeof window === "undefined" ? undefined : window
}

/**
 * Si el fallo es de un trozo de la app que ya no existe (justo después de publicar), recarga una sola vez y
 * devuelve `true`. Si ya recargó hace poco, devuelve `false` y deja que la app enseñe su error y el aviso.
 * La pantalla de error de la app puede llamarla con el error que recibe.
 */
export function recargarSiTrozoQueNoCarga(error: unknown, dondeEstoy: () => VentanaRecarga | undefined = ventana): boolean {
  const w = dondeEstoy()
  return !!w && esTrozoQueNoCarga(error) && recargarUnaVez(w)
}

function recargarUnaVez(w: VentanaRecarga): boolean {
  try {
    const guardada = w.sessionStorage.getItem(CLAVE_RECARGA)
    const ahora = Date.now()
    if (!puedeRecargarSola(guardada === null ? null : Number(guardada), ahora)) return false
    w.sessionStorage.setItem(CLAVE_RECARGA, String(ahora))
  } catch {
    // Sin almacenamiento (modo privado estricto): mejor no recargar que entrar en bucle.
    return false
  }
  w.location.reload()
  return true
}

let instalada = false

/** Escucha los trozos que no cargan (aviso de Vite y promesas sin atrapar). Se llama una vez, desde __root.tsx. */
export function instalarRecargaPorTrozo(dondeEstoy: () => VentanaRecarga | undefined = ventana): void {
  const w = dondeEstoy()
  if (instalada || !w) return
  instalada = true
  // Vite lo lanza cuando no puede precargar un trozo: siempre es un trozo de una versión que ya no está.
  w.addEventListener("vite:preloadError", (evento: Event) => {
    if (recargarUnaVez(w)) evento.preventDefault()
  })
  w.addEventListener("unhandledrejection", (evento: PromiseRejectionEvent) => {
    recargarSiTrozoQueNoCarga(evento.reason, dondeEstoy)
  })
}
