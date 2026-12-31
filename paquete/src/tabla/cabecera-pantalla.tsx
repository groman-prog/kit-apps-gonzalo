// Parte de arriba común de las pantallas (GRL-1217, decisión de Gonzalo del 31 dic 2026). Una línea con las pestañas (o el
// nombre, si no hay) y, a la derecha, información, «Más acciones» y un solo botón principal. Debajo, si hace falta, una
// línea del medio con lo propio de la pantalla (contadores que filtran). La barra de la tabla va después.
// No se va al desplazar (Gonzalo, 5 dic 2026) y deja su alto en la variable CSS `--kit-cabecera-alto` para que lo que
// va debajo (la tabla) sepa cuánto queda a la vista.
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { Desplegable, useDesplegable } from "./desplegable.js"
import { IconoHecho, IconoInfo, IconoMas, IconoPuntos, IconoVer } from "./iconos.js"

/** Atributos `data-…` que la app necesita en un control (para sus pruebas). */
export type AtributosDatos = { [clave: `data-${string}`]: string | number | boolean | undefined }

export type PestanaPantalla = {
  id: string
  titulo: string
  /** Número junto al nombre. Con 0 o sin él, no sale. */
  contador?: number | null
  /** Lo que dice el contador a quien usa lector de pantalla: «3 pendientes de revisar». */
  textoContador?: string
  atributos?: AtributosDatos
}

export type AccionPantalla = {
  titulo: string
  alPulsar: () => void
  /** Por defecto, el botón principal lleva «+». `null`: sin icono (no crea nada). */
  icono?: ReactNode
  deshabilitada?: boolean
  /** Por qué no se puede pulsar o qué hace. */
  ayuda?: string
  atributos?: AtributosDatos
}

export type CabeceraPantallaProps = {
  /** El nombre de la pantalla. Con pestañas no se ve (ya lo dice el menú), pero lo lee el lector de pantalla. */
  titulo: string
  pestanas?: readonly PestanaPantalla[]
  activa?: string
  alCambiarPestana?: (id: string) => void
  /** Leyenda y explicaciones: salen al pulsar la «i». */
  info?: ReactNode
  tituloInfo?: string
  /** Lo que se usa poco: menú «…». */
  masAcciones?: readonly AccionPantalla[]
  /** El único botón amarillo de la pantalla, el último a la derecha. */
  principal?: AccionPantalla
  /** Línea del medio: lo propio de la pantalla. Como mucho una; en el móvil se desliza de lado. */
  medio?: ReactNode
  /**
   * Selector del sitio de la barra del móvil («Menú» y el nombre) donde se ponen los botones por debajo de 768 px. Si no
   * está en la página, los botones se quedan en la cabecera.
   */
  ranuraMovil?: string
  /** Botones propios (forma de antes de la 1.9.0). */
  children?: ReactNode
  className?: string
}

const foco = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
// 32 px con ratón y 44 px en el móvil y en la tableta (MO1).
const alto = "h-8 max-md:h-11 pointer-coarse:h-11"
const claseSuave = `inline-flex ${alto} shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-background text-sm text-foreground hover:bg-muted aria-expanded:bg-muted disabled:cursor-not-allowed disabled:opacity-50 ${foco}`
const claseIcono = `${claseSuave} w-8 max-md:w-11 pointer-coarse:w-11`
const claseFilaMenu = `flex min-h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 max-md:min-h-11 pointer-coarse:min-h-11 ${foco}`
const MOVIL = "(max-width: 767.98px)"

/** El sitio de la barra del móvil, solo por debajo de 768 px. */
function useRanura(selector: string | undefined) {
  const [estado, setEstado] = useState<{ movil: boolean; ranura: Element | null }>({ movil: false, ranura: null })
  useLayoutEffect(() => {
    const consulta = window.matchMedia?.(MOVIL)
    if (!consulta) return
    const mirar = () => setEstado({ movil: consulta.matches, ranura: consulta.matches && selector ? document.querySelector(selector) : null })
    mirar()
    consulta.addEventListener("change", mirar)
    return () => consulta.removeEventListener("change", mirar)
  }, [selector])
  return estado
}

export function CabeceraPantalla({
  titulo,
  pestanas,
  activa,
  alCambiarPestana,
  info,
  tituloInfo = "Qué significa cada cosa",
  masAcciones,
  principal,
  medio,
  ranuraMovil = "[data-kit-ranura='cabecera']",
  children,
  className = "",
}: CabeceraPantallaProps) {
  const ref = useRef<HTMLElement | null>(null)
  const { movil, ranura } = useRanura(ranuraMovil)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const raiz = document.documentElement
    const poner = () => raiz.style.setProperty("--kit-cabecera-alto", `${el.offsetHeight}px`)
    poner()
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(poner)
    ro?.observe(el)
    return () => {
      ro?.disconnect()
      raiz.style.removeProperty("--kit-cabecera-alto")
    }
  }, [])

  const hayPestanas = (pestanas?.length ?? 0) > 0
  const hayBotones = Boolean(info || masAcciones?.length || principal || children)
  const botones = hayBotones ? (
    <div data-kit="cabecera-botones" className={`flex shrink-0 items-center gap-1.5 ${ranura ? "ml-auto" : ""}`}>
      {info ? <BotonInfo titulo={tituloInfo}>{info}</BotonInfo> : null}
      {masAcciones?.length ? <BotonMasAcciones acciones={masAcciones} /> : null}
      {children}
      {principal ? <BotonPrincipal accion={principal} /> : null}
    </div>
  ) : null
  // En el móvil: el nombre y los botones en una línea (la de «Menú» si la app deja sitio) y las pestañas debajo.
  const lineaNombre = !ranura && (!hayPestanas || movil)

  return (
    <header ref={ref} data-kit="cabecera-pantalla" className={`sticky top-0 z-20 flex shrink-0 flex-col bg-background ${className}`}>
      {lineaNombre ? (
        <div className="flex min-h-12 min-w-0 items-center gap-2">
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{titulo}</h1>
          {botones}
        </div>
      ) : (
        <h1 className="sr-only">{titulo}</h1>
      )}
      {hayPestanas ? (
        <div className="flex min-h-12 min-w-0 items-center gap-2">
          <Pestanas titulo={titulo} pestanas={pestanas!} activa={activa ?? pestanas![0].id} alCambiar={alCambiarPestana} />
          {movil ? null : botones}
        </div>
      ) : null}
      {medio ? (
        <div data-kit="cabecera-medio" className="flex min-w-0 items-center gap-1 overflow-x-auto pb-2 [scrollbar-width:none]">
          {medio}
        </div>
      ) : null}
      {ranura && botones ? createPortal(botones, ranura) : null}
    </header>
  )
}

// Cada pestaña puede poner su propia cabecera: al cambiar, la nueva recupera el foco de la pestaña que se ha pulsado.
let focoPendiente: string | null = null

function Pestanas({ titulo, pestanas, activa, alCambiar }: { titulo: string; pestanas: readonly PestanaPantalla[]; activa: string; alCambiar?: (id: string) => void }) {
  const lista = useRef<HTMLDivElement | null>(null)
  // La pestaña abierta se ve siempre, aunque la línea se deslice de lado.
  useEffect(() => {
    const caja = lista.current
    const el = caja?.querySelector<HTMLElement>("[aria-selected='true']")
    if (!caja || !el) return
    if (focoPendiente === activa) el.focus({ preventScroll: true })
    focoPendiente = null
    const c = caja.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    if (r.left < c.left) caja.scrollLeft -= c.left - r.left
    else if (r.right > c.right) caja.scrollLeft += r.right - c.right
  }, [activa])
  const cambiar = (id: string) => {
    if (id !== activa) focoPendiente = id
    alCambiar?.(id)
  }
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    const botones = Array.from(lista.current?.querySelectorAll<HTMLButtonElement>("[role='tab']") ?? [])
    const i = botones.indexOf(document.activeElement as HTMLButtonElement)
    if (i === -1) return
    const destino = e.key === "ArrowRight" ? (i + 1) % botones.length : e.key === "ArrowLeft" ? (i - 1 + botones.length) % botones.length : e.key === "Home" ? 0 : e.key === "End" ? botones.length - 1 : -1
    if (destino === -1) return
    e.preventDefault()
    botones[destino].focus()
    cambiar(pestanas[destino].id)
  }
  return (
    <div ref={lista} role="tablist" aria-label={titulo} onKeyDown={tecla} className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
      {pestanas.map((p) => {
        const abierta = p.id === activa
        return (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={abierta}
            tabIndex={abierta ? 0 : -1}
            {...p.atributos}
            className={`inline-flex ${alto} shrink-0 items-center gap-1.5 border-b-2 px-2.5 text-sm whitespace-nowrap ${abierta ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"} ${foco}`}
            onClick={() => cambiar(p.id)}
          >
            {p.titulo}
            {p.contador ? (
              <>
                <span aria-hidden="true" data-contador-pestana className="inline-flex min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-medium text-foreground tabular-nums">
                  {p.contador}
                </span>
                <span className="sr-only">{`, ${p.textoContador ?? p.contador}`}</span>
              </>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

function BotonPrincipal({ accion }: { accion: AccionPantalla }) {
  return (
    <button
      type="button"
      data-kit="accion-principal"
      disabled={accion.deshabilitada}
      title={accion.ayuda}
      {...accion.atributos}
      onClick={accion.alPulsar}
      className={`inline-flex ${alto} min-w-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium whitespace-nowrap text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring`}
    >
      {accion.icono === undefined ? <IconoMas /> : accion.icono}
      {accion.titulo}
    </button>
  )
}

function BotonInfo({ titulo, children }: { titulo: string; children: ReactNode }) {
  const menu = useDesplegable()
  return (
    <>
      <button ref={menu.boton} type="button" data-kit="cabecera-info" aria-label="Información" title={titulo} aria-expanded={menu.abierto} className={claseIcono} onClick={() => menu.setAbierto((a) => !a)}>
        <IconoInfo />
      </button>
      <Desplegable abierto={menu.abierto} ancla={menu.boton} alCerrar={menu.cerrar} titulo={titulo} ancho={560}>
        <div tabIndex={0} data-autofoco className="px-2 pt-1 pb-2 text-sm outline-none">
          {children}
        </div>
      </Desplegable>
    </>
  )
}

function BotonMasAcciones({ acciones }: { acciones: readonly AccionPantalla[] }) {
  const menu = useDesplegable()
  return (
    <>
      <button ref={menu.boton} type="button" data-kit="cabecera-mas" aria-label="Más acciones" title="Más acciones" aria-expanded={menu.abierto} className={claseIcono} onClick={() => menu.setAbierto((a) => !a)}>
        <IconoPuntos />
      </button>
      <Desplegable abierto={menu.abierto} ancla={menu.boton} alCerrar={menu.cerrar} titulo="Más acciones" ancho={280}>
        {acciones.map((a) => (
          <button
            key={a.titulo}
            type="button"
            disabled={a.deshabilitada}
            title={a.ayuda}
            {...a.atributos}
            className={claseFilaMenu}
            onClick={() => {
              // El foco vuelve al botón antes de abrir nada, para que una ventana lo devuelva ahí al cerrarse.
              menu.boton.current?.focus()
              menu.setAbierto(false)
              a.alPulsar()
            }}
          >
            {a.icono}
            {a.titulo}
          </button>
        ))}
      </Desplegable>
    </>
  )
}

export type ContadorPantalla<Id extends string = string> = {
  id: Id
  titulo: string
  valor: number
  icono?: ReactNode
  ayuda?: string
  /** El número en rojo o en color de aviso, con la clase de la app. */
  claseValor?: string
  atributos?: AtributosDatos
}

/** Contadores de la línea del medio: dicen cuántos hay y, al pulsar, dejan solo esos. Pulsar otra vez los quita. */
export function ContadoresPantalla<Id extends string>({
  etiqueta,
  contadores,
  activo,
  alCambiar,
  atributos,
}: {
  etiqueta: string
  contadores: readonly ContadorPantalla<Id>[]
  activo: Id | null
  alCambiar: (id: Id | null) => void
  atributos?: AtributosDatos
}) {
  return (
    <div role="group" aria-label={etiqueta} data-kit="contadores" {...atributos} className="flex shrink-0 items-center gap-1">
      {contadores.map((c) => {
        const pulsado = activo === c.id
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={pulsado}
            title={c.ayuda}
            {...c.atributos}
            onClick={() => alCambiar(pulsado ? null : c.id)}
            className={`inline-flex ${alto} shrink-0 items-center gap-1.5 rounded-md border px-2 text-sm whitespace-nowrap ${pulsado ? "border-foreground bg-muted font-medium" : "border-transparent hover:bg-muted"} ${foco}`}
          >
            {c.icono}
            <span data-contador-valor className={`font-medium tabular-nums ${c.claseValor ?? ""}`}>
              {c.valor.toLocaleString("es-ES")}
            </span>
            <span>{c.titulo}</span>
          </button>
        )
      })}
    </div>
  )
}

/** «Ver» con una sola respuesta (Pendientes, Verificados, Todos…). Va en `acciones` de la tabla. */
export function SelectorVer<Id extends string>({
  etiqueta = "Ver",
  valor,
  opciones,
  alCambiar,
  atributos,
}: {
  etiqueta?: string
  valor: Id
  opciones: readonly { id: Id; titulo: string }[]
  alCambiar: (id: Id) => void
  atributos?: AtributosDatos
}) {
  const id = useId()
  return (
    <span data-kit="ver" className={`inline-flex ${alto} max-w-full min-w-0 items-center gap-1.5 rounded-md border border-border bg-background pl-2.5 text-sm focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring`}>
      <label htmlFor={id} className="shrink-0 text-muted-foreground">
        {etiqueta}
      </label>
      <select id={id} value={valor} onChange={(e) => alCambiar(e.target.value as Id)} {...atributos} className="h-full min-w-0 cursor-pointer rounded-md bg-transparent pr-1 text-sm text-foreground outline-none max-sm:text-base">
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.titulo}
          </option>
        ))}
      </select>
    </span>
  )
}

export type OpcionVer = { id: string; titulo: string; marcada: boolean; alCambiar: (marcada: boolean) => void; atributos?: AtributosDatos }

/** «Ver» con varias respuestas que se suman (también los anulados, solo los no servidos…). Va en `acciones` de la tabla. */
export function MenuVer({ opciones, etiqueta = "Ver" }: { opciones: readonly OpcionVer[]; etiqueta?: string }) {
  const menu = useDesplegable()
  const marcadas = opciones.filter((o) => o.marcada).length
  if (opciones.length === 0) return null
  return (
    <>
      <button
        ref={menu.boton}
        type="button"
        data-kit="ver"
        aria-expanded={menu.abierto}
        className={`${claseSuave} px-2.5 ${marcadas ? "border-ring" : ""}`}
        onClick={() => menu.setAbierto((a) => !a)}
      >
        <IconoVer />
        {etiqueta}
        {marcadas ? <span className="tabular-nums">{marcadas}</span> : null}
      </button>
      <Desplegable abierto={menu.abierto} ancla={menu.boton} alCerrar={menu.cerrar} titulo={etiqueta} ancho={260}>
        {opciones.map((o) => (
          <button key={o.id} type="button" role="checkbox" aria-checked={o.marcada} {...o.atributos} className={claseFilaMenu} onClick={() => o.alCambiar(!o.marcada)}>
            <span aria-hidden="true" className={`flex size-4 shrink-0 items-center justify-center rounded-sm border ${o.marcada ? "border-primary bg-primary text-primary-foreground" : "border-input"}`}>
              {o.marcada ? <IconoHecho /> : null}
            </span>
            {o.titulo}
          </button>
        ))}
      </Desplegable>
    </>
  )
}
