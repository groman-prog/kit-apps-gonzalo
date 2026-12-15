// Franja «Tienes una respuesta a tu reporte» (GRL-965 en Core Arrebola; al kit en GRL-1051), común a las apps.
// Va en el marco, arriba del contenido de todas las pantallas con sesión. «Ver respuesta» abre el hilo y la X la
// oculta hasta que se cierre el navegador. En «Mis reportes» no sale. Si la consulta falla, no se pinta nada.
// La campanita junto a «Reportar» no cambia.
import { useEffect, useState, type ReactNode } from "react"

import { TEXTOS_FRANJA, franjaDeRespuestas, guardarIds, leerIds, type Almacen, type FranjaRespuestas, type PendienteRespuesta } from "./franja.js"

export interface PropsEnlaceRespuesta {
  franja: FranjaRespuestas
  className: string
  onClick: () => void
  children: ReactNode
}

export interface PropsAvisoRespuestaReporte {
  /** La ruta de ahora (pathname): se vuelve a mirar al cambiar de pantalla. */
  ruta: string
  /** Lee lo sin leer: `pendientesDeAvisos(...)` o `pendientesDeReportes(...)`. */
  leerPendientes: () => Promise<PendienteRespuesta[]>
  /**
   * El enlace con el router de la app. Con `franja.reporteId`, al hilo de ese reporte; sin él, a «Mis reportes».
   * Tiene que pasar `className`, `onClick` y `children` tal cual.
   */
  enlace: (props: PropsEnlaceRespuesta) => ReactNode
  /** Dónde está «Mis reportes» (ahí no sale). Por defecto, "/reportes". */
  rutaReportes?: string
  /** Prefijo de las claves del navegador. Por defecto, "avisos-respuesta". */
  clave?: string
  /**
   * Solo para apps sin tabla `notificacion` (lo sin leer sale de `tieneNovedad`): «Ver respuesta» lo recuerda en este
   * navegador para que la franja no vuelva por la misma respuesta. Con avisos, abrir el hilo ya los marca leídos.
   */
  recordarAlVer?: boolean
  /** Márgenes según el marco de la app. */
  className?: string
  /** Para apps con varios idiomas: traduce la clave en español (TEXTOS_FRANJA) con sus valores (`{n}`). */
  traducir?: (texto: string, valores?: Record<string, string | number>) => string
}

const sinTraducir = (texto: string, valores?: Record<string, string | number>) =>
  texto.replace(/\{(\w+)\}/g, (todo, clave: string) => (valores && clave in valores ? String(valores[clave]) : todo))

const BOTON =
  "inline-flex h-11 shrink-0 items-center justify-center rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:h-8"
const BOTON_ICONO =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-md text-foreground hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:size-8"

function almacen(tipo: "sessionStorage" | "localStorage"): Almacen | null {
  try {
    return typeof window === "undefined" ? null : window[tipo]
  } catch {
    return null
  }
}

function Campana() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.268 21a2 2 0 0 0 3.464 0" />
      <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
    </svg>
  )
}

function Cruz() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  )
}

export function AvisoRespuestaReporte({
  ruta,
  leerPendientes,
  enlace,
  rutaReportes = "/reportes",
  clave = "avisos-respuesta",
  recordarAlVer = false,
  className = "",
  traducir = sinTraducir,
}: PropsAvisoRespuestaReporte) {
  const [pendientes, setPendientes] = useState<PendienteRespuesta[]>([])
  const [ocultos, setOcultos] = useState<Set<string>>(() => new Set())
  const enReportes = ruta.startsWith(rutaReportes)
  const claveOcultos = `${clave}-ocultos`
  const claveVistos = `${clave}-vistos`

  useEffect(() => {
    const vistos = recordarAlVer ? leerIds(almacen("localStorage"), claveVistos) : new Set<string>()
    setOcultos(new Set([...leerIds(almacen("sessionStorage"), claveOcultos), ...vistos]))
  }, [claveOcultos, claveVistos, recordarAlVer])

  useEffect(() => {
    if (enReportes) return
    let vivo = true
    leerPendientes()
      .then((p) => vivo && setPendientes(p))
      .catch(() => vivo && setPendientes([]))
    return () => {
      vivo = false
    }
    // Se mira al entrar y al cambiar de pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ruta, enReportes])

  const franja = enReportes ? null : franjaDeRespuestas(pendientes, ocultos)
  if (!franja) return null
  const ids = franja.ids
  const uno = franja.reportes === 1
  const texto = uno ? traducir(TEXTOS_FRANJA.uno) : traducir(TEXTOS_FRANJA.varios, { n: franja.reportes })
  const boton = traducir(uno ? TEXTOS_FRANJA.verUno : TEXTOS_FRANJA.verVarios)
  const ocultarTexto = traducir(TEXTOS_FRANJA.ocultar)

  function ocultar() {
    setOcultos((actuales) => guardarIds(almacen("sessionStorage"), claveOcultos, actuales, ids))
  }

  function ver() {
    if (!recordarAlVer) return
    const vistos = guardarIds(almacen("localStorage"), claveVistos, leerIds(almacen("localStorage"), claveVistos), ids)
    setOcultos((actuales) => new Set([...actuales, ...vistos]))
  }

  return (
    <div
      role="status"
      data-aviso-respuesta
      className={`flex shrink-0 items-center gap-2 rounded-md border border-border bg-muted px-3 py-2 text-sm text-foreground ${className}`.trim()}
    >
      <Campana />
      <span className="min-w-0 flex-1">{texto}</span>
      {enlace({ franja, className: BOTON, onClick: ver, children: boton })}
      <button type="button" className={BOTON_ICONO} aria-label={ocultarTexto} title={ocultarTexto} onClick={ocultar}>
        <Cruz />
      </button>
    </div>
  )
}
