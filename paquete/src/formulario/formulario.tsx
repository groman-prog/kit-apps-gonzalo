// Formulario común (GRL-837, ficha «Formulario»; guía FO1 a FO8 y FO13). Sin dependencias: la app pone sus campos
// (los de shadcn, o los nativos) y el kit pone el orden, las comprobaciones, el botón y los avisos.
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import { erroresVisibles, hayErrores, iguales, primerError, type Comprobar, type Errores } from "./logica.js"

export type EstadoGuardado = "quieto" | "guardando" | "guardado" | "error"

export type OpcionesFormulario<V> = {
  /** Valores de partida (los guardados). Si cambian desde fuera y no hay cambios sin guardar, se recargan. */
  iniciales: V
  comprobar?: Comprobar<V>
  /** Guarda. Si lanza, el formulario no pierde lo escrito y enseña `mensajeError`. */
  alGuardar: (valores: V) => Promise<void> | void
  /** Tras guardar, lo guardado pasa a ser el punto de partida (por defecto, sí). */
  reiniciarAlGuardar?: boolean
}

export type Formulario<V> = {
  valores: V
  errores: Errores<V>
  estado: EstadoGuardado
  hayCambios: boolean
  mensajeError: string | null
  cambiar: <K extends keyof V & string>(campo: K, valor: V[K]) => void
  /** Al salir del campo se comprueba (FO5). */
  salir: (campo: keyof V & string) => void
  enviar: (e?: FormEvent) => Promise<boolean>
  descartar: () => void
  /** Props para el `<form>`: `noValidate`, `onSubmit` y la referencia para llevar el foco al primer error. */
  propsFormulario: { ref: (el: HTMLFormElement | null) => void; noValidate: true; onSubmit: (e: FormEvent) => void }
}

const MENSAJE_ERROR = "No se ha podido guardar. Revisa la conexión y vuelve a probar."

export function useFormulario<V extends Record<string, unknown>>({ iniciales, comprobar, alGuardar, reiniciarAlGuardar = true }: OpcionesFormulario<V>): Formulario<V> {
  const [base, setBase] = useState(iniciales)
  const [valores, setValores] = useState(iniciales)
  const [tocados, setTocados] = useState<ReadonlySet<string>>(() => new Set())
  const [enviado, setEnviado] = useState(false)
  const [estado, setEstado] = useState<EstadoGuardado>("quieto")
  const [mensajeError, setMensajeError] = useState<string | null>(null)
  const formulario = useRef<HTMLFormElement | null>(null)
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)
  const montado = useRef(true)

  const hayCambios = useMemo(() => !iguales(valores, base), [valores, base])

  // Si llegan otros valores guardados (por ejemplo, al abrir otra ficha) y no hay nada a medias, se recargan.
  const inicialesPrevios = useRef(iniciales)
  useEffect(() => {
    if (iguales(inicialesPrevios.current, iniciales)) return
    inicialesPrevios.current = iniciales
    if (hayCambios) return
    setBase(iniciales)
    setValores(iniciales)
    setTocados(new Set())
    setEnviado(false)
  }, [iniciales, hayCambios])

  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
      if (temporizador.current) clearTimeout(temporizador.current)
    }
  }, [])

  const todos = useMemo(() => (comprobar ? comprobar(valores) : {}), [comprobar, valores])
  const errores = useMemo(() => erroresVisibles(todos, tocados, enviado), [todos, tocados, enviado])

  const cambiar = useCallback(<K extends keyof V & string>(campo: K, valor: V[K]) => {
    setValores((v) => ({ ...v, [campo]: valor }))
    setEstado((e) => (e === "guardado" || e === "error" ? "quieto" : e))
  }, [])

  const salir = useCallback((campo: keyof V & string) => {
    setTocados((t) => (t.has(campo) ? t : new Set([...t, campo])))
  }, [])

  const enfocarPrimerError = useCallback((errs: Errores<V>) => {
    const form = formulario.current
    if (!form) return
    const orden = Array.from(form.querySelectorAll<HTMLElement>("[data-campo]")).map((el) => el.dataset.campo ?? "")
    const campo = primerError(errs, orden)
    if (!campo) return
    requestAnimationFrame(() => {
      const caja = form.querySelector<HTMLElement>(`[data-campo="${CSS.escape(campo)}"]`)
      const control = caja?.querySelector<HTMLElement>("input, select, textarea, button, [tabindex]") ?? caja
      control?.focus()
    })
  }, [])

  const enviar = useCallback(
    async (e?: FormEvent) => {
      e?.preventDefault()
      if (estado === "guardando") return false
      setEnviado(true)
      const errs = comprobar ? comprobar(valores) : {}
      if (hayErrores(errs)) {
        enfocarPrimerError(errs)
        return false
      }
      setEstado("guardando")
      setMensajeError(null)
      try {
        await alGuardar(valores)
        if (!montado.current) return true
        if (reiniciarAlGuardar) {
          setBase(valores)
          setTocados(new Set())
          setEnviado(false)
        }
        setEstado("guardado")
        if (temporizador.current) clearTimeout(temporizador.current)
        temporizador.current = setTimeout(() => montado.current && setEstado((s) => (s === "guardado" ? "quieto" : s)), 2500)
        return true
      } catch (err) {
        if (!montado.current) return false
        setEstado("error")
        setMensajeError(err instanceof Error && err.message ? err.message : MENSAJE_ERROR)
        return false
      }
    },
    [alGuardar, comprobar, enfocarPrimerError, estado, reiniciarAlGuardar, valores],
  )

  const descartar = useCallback(() => {
    setValores(base)
    setTocados(new Set())
    setEnviado(false)
    setEstado("quieto")
    setMensajeError(null)
  }, [base])

  const propsFormulario = useMemo(
    () => ({
      ref: (el: HTMLFormElement | null) => {
        formulario.current = el
      },
      noValidate: true as const,
      onSubmit: (e: FormEvent) => void enviar(e),
    }),
    [enviar],
  )

  return { valores, errores, estado, hayCambios, mensajeError, cambiar, salir, enviar, descartar, propsFormulario }
}

// ---- Campo: etiqueta encima, control, ayuda debajo y error al final, junto al campo (FO1, FO2, FO5) ----

export type PropsControl = {
  id: string
  name: string
  "aria-invalid": boolean | undefined
  "aria-describedby": string | undefined
  required: boolean | undefined
}

export function Campo({
  nombre,
  etiqueta,
  ayuda,
  error,
  opcional,
  obligatorio,
  className = "",
  children,
}: {
  /** Nombre del campo en los valores. Sirve para llevar el foco al primer error. */
  nombre: string
  etiqueta: ReactNode
  ayuda?: ReactNode
  error?: string
  /** Muestra «(opcional)» junto a la etiqueta (FO3). */
  opcional?: boolean
  obligatorio?: boolean
  className?: string
  children: (props: PropsControl) => ReactNode
}) {
  const id = useId()
  const idAyuda = `${id}-ayuda`
  const idError = `${id}-error`
  const describe = [error ? idError : null, ayuda ? idAyuda : null].filter(Boolean).join(" ") || undefined
  return (
    <div data-kit="campo" data-campo={nombre} className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {etiqueta}
        {opcional ? <span className="font-normal text-muted-foreground"> (opcional)</span> : null}
      </label>
      {children({ id, name: nombre, "aria-invalid": error ? true : undefined, "aria-describedby": describe, required: obligatorio || undefined })}
      {ayuda ? (
        <p id={idAyuda} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      ) : null}
      {error ? (
        <p id={idError} className="flex items-start gap-1 text-sm text-destructive">
          <IconoAviso />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  )
}

/** Clase de un campo nativo con las medidas comunes: 32 px en escritorio, 44 px y texto de 16 px en el móvil (FO7). */
export const claseControl =
  "h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50 max-sm:h-11 max-sm:text-base"

function IconoAviso() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  )
}

// ---- Botón Guardar: «Guardar», «Guardando…» y «Guardado» (FO8) ----

export const TEXTOS_GUARDAR: Record<EstadoGuardado, string> = {
  quieto: "Guardar",
  guardando: "Guardando…",
  guardado: "Guardado",
  error: "Guardar",
}

export function BotonGuardar({
  estado,
  hayCambios,
  etiqueta = "Guardar",
  className = "",
}: {
  estado: EstadoGuardado
  /** Sin cambios, el botón está desactivado (FO8). */
  hayCambios: boolean
  /** Para un alta, por ejemplo «Crear obra». Guardando y guardado no cambian. */
  etiqueta?: string
  className?: string
}) {
  const texto = estado === "quieto" || estado === "error" ? etiqueta : TEXTOS_GUARDAR[estado]
  return (
    <button
      type="submit"
      data-kit="boton-guardar"
      data-estado={estado}
      aria-disabled={!hayCambios || estado === "guardando" || undefined}
      disabled={(!hayCambios && estado !== "guardado") || estado === "guardando"}
      className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed max-sm:h-11 ${className}`}
      onClick={(e) => {
        if (estado === "guardando" || estado === "guardado") e.preventDefault()
      }}
    >
      {texto}
      <span className="sr-only" aria-live="polite">
        {estado === "guardado" ? "Cambios guardados" : ""}
      </span>
    </button>
  )
}

/** Error al guardar, debajo del botón y con lo escrito intacto. */
export function ErrorGuardar({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null
  return (
    <p role="alert" className="flex items-start gap-1 text-sm text-destructive">
      <IconoAviso />
      <span>{mensaje}</span>
    </p>
  )
}

// ---- Avisos: cambios sin guardar (FO8) y confirmar al borrar (FO13) ----

/** Pide confirmación al cerrar la pestaña con cambios sin guardar (el aviso del navegador no admite texto propio). */
export function useAvisoAlCerrar(hayCambios: boolean) {
  useEffect(() => {
    if (!hayCambios) return
    const aviso = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", aviso)
    return () => window.removeEventListener("beforeunload", aviso)
  }, [hayCambios])
}

export function DialogoAviso({
  abierto,
  titulo,
  texto,
  confirmar,
  cancelar = "Cancelar",
  peligro,
  alConfirmar,
  alCancelar,
}: {
  abierto: boolean
  /** Dice lo mismo que el botón que lo abre (FO13). */
  titulo: string
  texto?: ReactNode
  confirmar: string
  cancelar?: string
  peligro?: boolean
  alConfirmar: () => void
  alCancelar: () => void
}) {
  const idTitulo = useId()
  const idTexto = useId()
  const botonCancelar = useRef<HTMLButtonElement | null>(null)
  const panel = useRef<HTMLDivElement | null>(null)
  const previo = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!abierto) return
    previo.current = document.activeElement as HTMLElement | null
    botonCancelar.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        alCancelar()
      }
      if (e.key === "Tab" && panel.current) {
        const focos = Array.from(panel.current.querySelectorAll<HTMLElement>("button"))
        const [primero, ultimo] = [focos[0], focos[focos.length - 1]]
        if (e.shiftKey && document.activeElement === primero) {
          e.preventDefault()
          ultimo?.focus()
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault()
          primero?.focus()
        }
      }
    }
    document.addEventListener("keydown", tecla, true)
    return () => {
      document.removeEventListener("keydown", tecla, true)
      previo.current?.focus?.()
    }
  }, [abierto, alCancelar])

  if (!abierto || typeof document === "undefined") return null
  return createPortal(
    <div data-kit="dialogo-aviso" className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/10 p-4 sm:items-center">
      <div
        ref={panel}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={texto ? idTexto : undefined}
        className="flex w-full max-w-md flex-col gap-3 rounded-md border border-border bg-background p-4 text-foreground"
      >
        <h2 id={idTitulo} className="text-base font-semibold">
          {titulo}
        </h2>
        {texto ? (
          <div id={idTexto} className="text-sm text-muted-foreground">
            {texto}
          </div>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={botonCancelar}
            type="button"
            className="inline-flex h-8 items-center justify-center rounded-md border border-border bg-background px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-sm:h-11"
            onClick={alCancelar}
          >
            {cancelar}
          </button>
          <button
            type="button"
            className={`inline-flex h-8 items-center justify-center rounded-md px-3 text-sm font-medium hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-sm:h-11 ${peligro ? "bg-destructive/10 text-destructive hover:bg-destructive/20" : "bg-primary text-primary-foreground"}`}
            onClick={alConfirmar}
          >
            {confirmar}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** El aviso de «Tienes cambios sin guardar», con sus textos fijos (FO8). */
export function AvisoCambiosSinGuardar({ abierto, alSeguir, alSalir }: { abierto: boolean; alSeguir: () => void; alSalir: () => void }) {
  return (
    <DialogoAviso
      abierto={abierto}
      titulo="Tienes cambios sin guardar"
      texto="Si sales ahora, se pierden."
      cancelar="Seguir editando"
      confirmar="Salir sin guardar"
      peligro
      alCancelar={alSeguir}
      alConfirmar={alSalir}
    />
  )
}
