// Tabla común de las apps (GRL-837). Hace lo de Compras de Core Arrebola más agrupar y ordenar por varias columnas
// (fichas de GRL-836, reglas TA de docs/guia.md). Compacta: una barra en una línea, filas de 32 px y lo demás dentro
// de los menús. Las cabeceras no se van al desplazar: la de la tabla arriba, los totales abajo y las columnas fijas
// a la izquierda (Gonzalo, 5 dic 2026).
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as EventoTecla,
  type ReactNode,
} from "react"
import { Desplegable, claseBoton, claseBotonActivo, claseBotonPlano, claseCampo, useDesplegable } from "./desplegable.js"
import { descargarCsv, nombreArchivoCsv } from "./csv.js"
import { descargarXlsx, nombreArchivo } from "./excel.js"
import { hojaDeLaVista } from "./exportar.js"
import {
  IconoAgrupar,
  IconoAviso,
  IconoBuscar,
  IconoCerrar,
  IconoChevron,
  IconoChincheta,
  IconoColumnas,
  IconoExportar,
  IconoFiltro,
  IconoFlechaAbajo,
  IconoFlechaArriba,
  IconoMas,
  IconoOrdenar,
} from "./iconos.js"
import {
  ANCHO_MAX,
  ANCHO_MIN,
  COLUMNAS_VACIAS,
  MAX_FIJAS,
  MAX_ORDEN,
  agruparFilas,
  alternarFija,
  aplicarVista,
  calcularTotales,
  columnasAPintar,
  cuantasPegadas,
  esNegativo,
  esAgrupable,
  fijasEnVigor,
  filtroActivo,
  filtroVacio,
  filtrosActivos,
  hayCambiosColumnas,
  hayCambiosVista,
  vistaDeFabrica,
  idsEnOrden,
  limitarAncho,
  llevarColumna,
  moverColumna,
  opcionesDeColumna,
  ordenAlPulsar,
  textoFiltro,
  type ColumnaLogica,
  type Direccion,
  type EstadoVista,
  type FiltroColumna,
  type ValorCelda,
} from "./logica.js"
import type { AlmacenPreferencias } from "./preferencias.js"
import { formatoFecha, formatoImporte, formatoNumero } from "../formato.js"
import { usePreferenciaTabla } from "./use-preferencia-tabla.js"
import { PanelHijas } from "./panel-hijas.js"

export type ColumnaTabla<F, H = never> = ColumnaLogica<F> & {
  /** Lo que se pinta en la celda. Si falta, el texto de la celda con el formato del tipo. */
  celda?: (fila: F) => ReactNode
  /** Ancho de fábrica en px (TA1). */
  ancho?: number
  /** Oculta de fábrica: sale en el menú «Columnas», apagada. */
  oculta?: boolean
  /**
   * Fija de fábrica (GRL-1000): sale junto a la primera columna y nunca se quita por falta de ancho, tampoco en el móvil.
   * Si no cabe pegada a la izquierda, se llega a ella desplazando la tabla de lado. Como mucho, tres con la primera
   * (TA13). La persona puede soltarla en «Columnas». Quien ya tenía columnas guardadas en esa tabla conserva las suyas.
   */
  fija?: boolean
  /** Importancia en pantallas estrechas: 1 es la que más. Sin número, la que menos (TA21). */
  prioridad?: number
  /** Texto del total al pie. Si falta, el número con el formato del tipo. */
  formatoTotal?: (total: number) => string
  /**
   * GRL-1053: negativos en rojo, con el «−» delante y un icono de aviso (CO3, CO5, TI9), en las celdas y en los totales.
   * Solo en columnas de número o de importe. Si la columna tiene `celda` o `celdaTotal`, esa parte la pinta la app.
   */
  negativoEnRojo?: boolean
  /**
   * GRL-1053: lo que se pinta en el total del pie y en los subtotales de grupo, con su color si hace falta (por ejemplo,
   * verde si es real y amarillo si es estimado). Recibe el total y las filas que suma. Si falta, `formatoTotal`.
   */
  celdaTotal?: (total: number | null, filas: readonly F[]) => ReactNode
  /** Valor para Excel, si no es el de la celda. */
  exportar?: (fila: F) => string | number | null
  /** Lo que se pinta bajo esta columna en una fila hija (GRL-1054). Sin ella, la celda de la hija va vacía (TA11). */
  celdaHija?: (hija: H, padre: F) => ReactNode
}

/** Filas que se despliegan (GRL-1054, TA6 a TA10): un pedido con sus líneas debajo, en las mismas columnas. */
export type FilasHijas<F, H> = {
  /** Las hijas de una fila (las líneas de un pedido). Una fila sin hijas no lleva chevron, solo su hueco (TA8). */
  de: (fila: F) => readonly H[]
  idHija: (hija: H) => string
  /** «líneas»: para «Ver líneas de PED-0042» y el panel del móvil. De fábrica, «líneas». */
  nombrePlural?: string
  /** Nombre de la fila en el chevron y en el panel del móvil («PED-0042»). Si falta, el texto de la primera columna. */
  nombreFila?: (fila: F) => string
  /** Pulsar una hija (o Intro sobre ella) abre su detalle. Los controles de dentro no propagan el clic (TA18). En el
   * panel del móvil, el nombre de cada hija es un botón que cierra el panel y abre el detalle. */
  alPulsar?: (hija: H, padre: F) => void
  /** La hija cuyo detalle está abierto (su `idHija`): su fila se resalta como la fila seleccionada (TA17). Si no se ve
   * (la fila está plegada, o la tabla es estrecha y no despliega), se resalta la fila de la que cuelga. */
  seleccionada?: string | null
}

export type TablaProps<F, H = never> = {
  /** Nombre fijo de la tabla: con él se guarda lo que la persona cambia (TA31). No lo cambies sin motivo. */
  id: string
  /** Nombre accesible y nombre del Excel: «Hojillas», «Fichajes»… */
  titulo: string
  columnas: readonly ColumnaTabla<F, H>[]
  filas: readonly F[]
  idFila: (fila: F) => string
  /** Dónde guardar las preferencias. Sin almacén, en el navegador. */
  almacen?: AlmacenPreferencias
  /** Botones propios a la derecha de la barra (por ejemplo, «+ Nuevo trabajador…»). */
  acciones?: ReactNode
  /** Pulsar una fila (o Intro sobre ella) abre su detalle (TA18). */
  alPulsarFila?: (fila: F) => void
  seleccionada?: string | null
  cargando?: boolean
  error?: string | null
  alReintentar?: () => void
  /** Vacío de primer uso (ST4): título sin punto, una frase y el botón que crea. */
  vacio?: { titulo: string; texto?: string; accion?: ReactNode }
  /** «hojillas», «fichajes»…: para «No hay hojillas con esos filtros» (ST5). */
  nombrePlural?: string
  /** Carga por partes desde el servidor (TA29): hay más filas que pedir. */
  hayMas?: boolean
  cargarMas?: () => void
  cargandoMas?: boolean
  /** «pantalla» llena hasta el pie de la ventana (la tabla principal); «ajustado» no pasa de una pantalla. */
  alto?: "pantalla" | "ajustado"
  /** Si falla al guardar las preferencias (no se ve en pantalla: la app puede avisar). */
  alFallarPreferencias?: (error: unknown) => void
  /** Cómo se ve la tabla la primera vez y al pulsar «Restablecer vista» (por ejemplo, agrupada por estado). */
  vistaInicial?: Partial<EstadoVista>
  /** Botón «Exportar» (CSV y Excel de la vista actual, TA28). De fábrica, sí: `false` lo quita (GRL-988). */
  exportable?: boolean
  /** Texto que la búsqueda mira además de las columnas visibles (TA24), por ejemplo los formatos y lotes de las líneas. */
  textoBusqueda?: (fila: F) => string
  /**
   * Avisa a la app de las filas que quedan tras la búsqueda y los filtros, en su orden (issue 597 de Core Arrebola), para
   * usarlas fuera de la tabla, por ejemplo en una exportación propia. Son todas, también las que aún no se han pintado y
   * las de los grupos plegados. Se llama al montar y solo cuando cambian.
   */
  alCambiarFilasVistas?: (filas: readonly F[]) => void
  /** Filas que se despliegan (GRL-1054). En el ordenador, las hijas salen debajo; en el móvil, en un panel a pantalla
   * completa. Las filas abiertas no se recuerdan: al entrar, todas plegadas. Exportar baja solo las filas padre. */
  hijas?: FilasHijas<F, H>
}

const ANCHO_TIPO: Record<ColumnaLogica<unknown>["tipo"], number> = { texto: 200, numero: 96, importe: 120, fecha: 104, lista: 140 }
const ALTO_FILA = 32
const PASO_CARGA = 100
const ANCHO_ESTRECHO = 640
/** Sangría por nivel de las filas hijas (TA7): 20 px, definida solo aquí. */
export const PASO_NIVEL = 20

const alineaDerecha = (tipo: ColumnaLogica<unknown>["tipo"]) => tipo === "numero" || tipo === "importe" || tipo === "fecha"

/** Texto de una celda según su tipo, con números y fechas en español de España. */
export function formatoCelda(tipo: ColumnaLogica<unknown>["tipo"], v: ValorCelda): string {
  if (v === null || v === undefined || v === "") return ""
  if (tipo === "numero" && typeof v === "number") return formatoNumero(v)
  if (tipo === "importe" && typeof v === "number") return formatoImporte(v)
  if (tipo === "fecha" && typeof v === "string") return formatoFecha(v) || v
  if (Array.isArray(v)) return v.join(", ")
  if (typeof v === "boolean") return v ? "Sí" : "No"
  return String(v)
}

/** GRL-1053: un negativo en rojo, con icono de aviso además del «−» (el color nunca es la única señal, CO3). */
function Negativo({ children }: { children: ReactNode }) {
  return (
    <span data-negativo="" className="inline-flex max-w-full items-center gap-1 text-destructive">
      <IconoAviso className="size-3.5 shrink-0" />
      <span className="min-w-0 truncate">{children}</span>
    </span>
  )
}

export function Tabla<F, H = never>(props: TablaProps<F, H>) {
  const { id, titulo, columnas, filas, idFila, almacen, acciones, alPulsarFila, seleccionada, cargando, error, alReintentar, vacio, nombrePlural = "filas", hayMas, cargarMas, cargandoMas, alto = "pantalla", alFallarPreferencias, vistaInicial, exportable = true, hijas, textoBusqueda, alCambiarFilasVistas } = props
  const textoVistaInicial = JSON.stringify(vistaInicial ?? {})
  const fabricaVista = useMemo(() => vistaDeFabrica(JSON.parse(textoVistaInicial) as Partial<EstadoVista>), [textoVistaInicial])
  const ids = useMemo(() => columnas.map((c) => c.id), [columnas])
  const ocultasFabrica = useMemo(() => columnas.filter((c) => c.oculta).map((c) => c.id), [columnas])
  const fijasFabrica = useMemo(() => columnas.filter((c) => c.fija).map((c) => c.id), [columnas])
  const [pref, cambiarPref] = usePreferenciaTabla({ idTabla: id, ids, ocultasFabrica, fijasFabrica, vistaFabrica: fabricaVista, almacen, alFallar: alFallarPreferencias })
  const { vista, columnas: estadoCol } = pref
  const cambiarVista = useCallback((f: (v: typeof vista) => typeof vista) => cambiarPref((p) => ({ ...p, vista: f(p.vista) })), [cambiarPref])
  const cambiarColumnas = useCallback((f: (c: typeof estadoCol) => typeof estadoCol) => cambiarPref((p) => ({ ...p, columnas: f(p.columnas) })), [cambiarPref])

  // Ancho del contenedor: en pantallas estrechas salen columnas por prioridad (TA21).
  const caja = useRef<HTMLDivElement | null>(null)
  const [anchoCaja, setAnchoCaja] = useState(0)
  const [altoMax, setAltoMax] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = caja.current
    if (!el) return
    const medir = () => {
      setAnchoCaja(el.clientWidth)
      const arriba = el.getBoundingClientRect().top + window.scrollY
      const cabecera = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--kit-cabecera-alto")) || 0
      setAltoMax(alto === "pantalla" ? Math.max(280, window.innerHeight - arriba - 16) : Math.max(280, window.innerHeight - cabecera - 16))
    }
    medir()
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir)
    ro?.observe(el)
    window.addEventListener("resize", medir)
    return () => {
      ro?.disconnect()
      window.removeEventListener("resize", medir)
    }
  }, [alto])

  const anchoDe = useCallback((c: ColumnaTabla<F>) => estadoCol.anchos[c.id] ?? c.ancho ?? ANCHO_TIPO[c.tipo], [estadoCol.anchos])

  const quitadas = useMemo(() => {
    const res = new Set<string>()
    if (anchoCaja === 0 || anchoCaja >= ANCHO_ESTRECHO) return res
    const pintables = columnasAPintar(columnas, estadoCol)
    let usado = pintables.filter((p) => p.fija).reduce((s, p) => s + anchoDe(p.columna), 0)
    const resto = pintables.filter((p) => !p.fija).sort((a, b) => (a.columna.prioridad ?? 99) - (b.columna.prioridad ?? 99))
    resto.forEach((p, i) => {
      const w = anchoDe(p.columna)
      if (i > 0 && usado + w > anchoCaja) res.add(p.columna.id)
      else usado += w
    })
    return res
  }, [anchoCaja, columnas, estadoCol, anchoDe])

  // `fija` es aquí la que va pegada a la izquierda: las fijas que no caben pegadas se pintan a continuación (GRL-1000).
  const pintadas = useMemo(() => {
    const todas = columnasAPintar(columnas, estadoCol, quitadas)
    const pegadas = cuantasPegadas(todas.filter((p) => p.fija).map((p) => anchoDe(p.columna)), anchoCaja)
    return todas.map((p, i) => ({ ...p, fija: p.fija && i < pegadas }))
  }, [columnas, estadoCol, quitadas, anchoDe, anchoCaja])
  const visiblesUsuario = useMemo(() => columnasAPintar(columnas, estadoCol).map((p) => p.columna), [columnas, estadoCol])
  const izquierdas = useMemo(() => {
    const res: Record<string, number> = {}
    let x = 0
    for (const p of pintadas) {
      if (!p.fija) break
      res[p.columna.id] = x
      x += anchoDe(p.columna)
    }
    return res
  }, [pintadas, anchoDe])

  const resultado = useMemo(() => aplicarVista(filas, columnas, vista, visiblesUsuario, textoBusqueda), [filas, columnas, vista, visiblesUsuario, textoBusqueda])
  // Solo si cambia alguna fila o su orden: las columnas suelen llegar nuevas en cada pintado y, sin comparar, una app que
  // guarde las filas en su estado entraría en un bucle.
  const avisadas = useRef<readonly F[] | null>(null)
  useEffect(() => {
    const antes = avisadas.current
    if (!alCambiarFilasVistas || (antes && antes.length === resultado.length && antes.every((f, i) => f === resultado[i]))) return
    avisadas.current = resultado
    alCambiarFilasVistas(resultado)
  }, [resultado, alCambiarFilasVistas])
  const columnaGrupo = vista.grupo ? columnas.find((c) => c.id === vista.grupo && esAgrupable(c)) : undefined
  const grupoOrdenado = columnaGrupo ? vista.orden.some((o) => o.id === columnaGrupo.id) : false
  const grupos = useMemo(
    () => (columnaGrupo ? agruparFilas(resultado, columnaGrupo, grupoOrdenado) : null),
    [resultado, columnaGrupo, grupoOrdenado],
  )
  const totales = useMemo(() => calcularTotales(resultado, columnas), [resultado, columnas])
  const hayTotales = columnas.some((c) => c.total)
  const activos = filtrosActivos(vista, columnas)
  const plegados = useMemo(() => new Set(vista.plegados), [vista.plegados])

  // Filas que se despliegan (GRL-1054). Las abiertas no se guardan: al entrar, todas plegadas. En pantalla estrecha,
  // las hijas se abren en un panel a pantalla completa en vez de debajo de la fila.
  const [desplegadas, setDesplegadas] = useState<ReadonlySet<string>>(() => new Set())
  const [panelDe, setPanelDe] = useState<string | null>(null)
  const estrecha = anchoCaja > 0 && anchoCaja < ANCHO_ESTRECHO
  const nombreHijas = hijas?.nombrePlural ?? "líneas"
  const nombreDeFila = (fila: F) => {
    if (hijas?.nombreFila) return hijas.nombreFila(fila)
    const c = columnas[0]
    return c ? formatoCelda(c.tipo, c.texto ? c.texto(fila) : c.valor(fila)) : idFila(fila)
  }
  const tieneHijas = (fila: F) => (hijas ? hijas.de(fila).length > 0 : false)
  const abrirHijas = (fila: F, abrir: boolean) => {
    const clave = idFila(fila)
    if (estrecha) {
      setPanelDe(abrir ? clave : null)
      return
    }
    setDesplegadas((d) => {
      if (d.has(clave) === abrir) return d
      const nuevo = new Set(d)
      if (abrir) nuevo.add(clave)
      else nuevo.delete(clave)
      return nuevo
    })
  }

  // Carga por partes (TA29): se pintan las primeras filas y se añaden al llegar al final.
  const [limite, setLimite] = useState(PASO_CARGA)
  useEffect(() => setLimite(PASO_CARGA), [vista.orden, vista.filtros, vista.busqueda, vista.grupo])
  const centinela = useRef<HTMLTableRowElement | null>(null)
  const totalFilas = resultado.length
  useEffect(() => {
    const el = centinela.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(
      (entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return
        if (limite < totalFilas) setLimite((l) => l + PASO_CARGA)
        else if (hayMas && !cargandoMas) cargarMas?.()
      },
      { root: caja.current, rootMargin: "200px" },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [limite, totalFilas, hayMas, cargandoMas, cargarMas])

  // Menús.
  const menuFiltros = useDesplegable()
  const menuOrden = useDesplegable()
  const menuGrupo = useDesplegable()
  const menuColumnas = useDesplegable()
  const menuExportar = useDesplegable()
  const [filtroAbierto, setFiltroAbierto] = useState<string | null>(null)
  const anclaFiltro = useRef<HTMLElement | null>(null)

  const abrirFiltroDe = (idCol: string, boton: HTMLElement | null) => {
    anclaFiltro.current = boton
    setFiltroAbierto(idCol)
    menuFiltros.setAbierto(true)
  }

  const ponerFiltro = (idCol: string, f: FiltroColumna) =>
    cambiarVista((v) => {
      const filtros = { ...v.filtros }
      if (filtroActivo(f)) filtros[idCol] = f
      else delete filtros[idCol]
      return { ...v, filtros }
    })
  const quitarFiltros = () => cambiarVista((v) => ({ ...v, filtros: {}, busqueda: "" }))

  // GRL-988: «Exportar» baja la vista actual, en CSV (para Excel de España) o en Excel; con la agrupación, grupo a grupo.
  const exportar = (formato: "csv" | "excel") => {
    menuExportar.cerrar(false)
    const hoja = hojaDeLaVista(resultado, visiblesUsuario, columnaGrupo && grupos ? { columna: columnaGrupo, grupos } : null)
    if (formato === "csv") {
      descargarCsv({ columnas: hoja.columnas.map(({ titulo, tipo }) => ({ titulo, tipo })), filas: hoja.filas }, nombreArchivoCsv(titulo))
      return
    }
    descargarXlsx(
      {
        nombre: titulo,
        columnas: hoja.columnas.map(({ columna, titulo: t, tipo }) => ({ titulo: t, tipo, ancho: Math.round(anchoDe(columna) / 7) })),
        filas: hoja.filas,
      },
      nombreArchivo(titulo),
    )
  }


  // Arrastrar la cabecera para cambiar el orden (TA26) y su borde para el ancho (TA15).
  const [arrastrando, setArrastrando] = useState<string | null>(null)
  const [destino, setDestino] = useState<{ id: string; lado: "antes" | "despues" } | null>(null)
  const empezarAncho = (c: ColumnaTabla<F>, x0: number) => {
    const w0 = anchoDe(c)
    const mover = (e: PointerEvent) => cambiarColumnas((s) => ({ ...s, anchos: { ...s.anchos, [c.id]: limitarAncho(w0 + e.clientX - x0) } }))
    const soltar = () => {
      window.removeEventListener("pointermove", mover)
      window.removeEventListener("pointerup", soltar)
    }
    window.addEventListener("pointermove", mover)
    window.addEventListener("pointerup", soltar)
  }
  const anchoTeclado = (c: ColumnaTabla<F>, e: EventoTecla) => {
    const paso = e.shiftKey ? 32 : 8
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault()
      const w = limitarAncho(anchoDe(c) + (e.key === "ArrowRight" ? paso : -paso))
      cambiarColumnas((s) => ({ ...s, anchos: { ...s.anchos, [c.id]: w } }))
    } else if (e.key === "Enter") {
      e.preventDefault()
      restablecerAncho(c.id)
    }
  }
  const restablecerAncho = (idCol: string) =>
    cambiarColumnas((s) => {
      const anchos = { ...s.anchos }
      delete anchos[idCol]
      return { ...s, anchos }
    })

  // Teclado en las filas (TA19): arriba y abajo mueven, Intro abre.
  const teclaFila = (e: EventoTecla<HTMLTableRowElement>, fila: F) => {
    // Solo la fila: las teclas de un campo dentro de una celda (un desplegable, una casilla) son de ese campo.
    if (e.target !== e.currentTarget) return
    if (e.key === "Enter" && alPulsarFila) {
      e.preventDefault()
      alPulsarFila(fila)
      return
    }
    // Filas que se despliegan (TA19): derecha abre, izquierda cierra; sin detalle, Intro también.
    if (hijas && tieneHijas(fila) && (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Enter")) {
      e.preventDefault()
      const abierta = desplegadas.has(idFila(fila))
      abrirHijas(fila, e.key === "Enter" ? estrecha || !abierta : e.key === "ArrowRight")
      return
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
    e.preventDefault()
    moverFoco(e.currentTarget, e.key === "ArrowDown" ? 1 : -1)
  }
  const moverFoco = (desde: HTMLTableRowElement, paso: 1 | -1) => {
    // Arriba y abajo pasan también por las hijas que se pueden abrir (TA19).
    const todas = Array.from(caja.current?.querySelectorAll<HTMLTableRowElement>("tbody tr[data-fila], tbody tr[data-hija][tabindex]") ?? [])
    todas[todas.indexOf(desde) + paso]?.focus()
  }
  // Teclado en una hija: Intro abre su detalle; izquierda vuelve a su fila; arriba y abajo mueven.
  const teclaHija = (e: EventoTecla<HTMLTableRowElement>, padre: F, hija: H) => {
    if (e.target !== e.currentTarget) return
    if (e.key === "Enter" && hijas?.alPulsar) {
      e.preventDefault()
      hijas.alPulsar(hija, padre)
    } else if (e.key === "ArrowLeft") {
      e.preventDefault()
      caja.current?.querySelector<HTMLTableRowElement>(`tbody tr[data-fila="${CSS.escape(idFila(padre))}"]`)?.focus()
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      moverFoco(e.currentTarget, e.key === "ArrowDown" ? 1 : -1)
    }
  }

  const anchoTotal = pintadas.reduce((s, p) => s + anchoDe(p.columna), 0)
  const numColumnas = pintadas.length + 1
  const idBuscar = useId()
  const cambiosVista = hayCambiosVista(vista, fabricaVista)
  const cambiosColumnas = hayCambiosColumnas(estadoCol, ids, ocultasFabrica, fijasFabrica)
  const primeraTotal = pintadas.findIndex((p) => p.columna.total)

  // ---- Celdas ----

  const estiloCelda = (c: ColumnaTabla<F>, fija: boolean) => (fija ? { left: izquierdas[c.id] } : undefined)

  const cabecera = (c: ColumnaTabla<F>, fija: boolean, i: number) => {
    const regla = vista.orden.findIndex((r) => r.id === c.id)
    const dir = regla === -1 ? null : vista.orden[regla].dir
    const filtrada = filtroActivo(vista.filtros[c.id])
    const derecha = alineaDerecha(c.tipo)
    const ultimaFija = fija && pintadas[i + 1] && !pintadas[i + 1].fija
    return (
      <th
        key={c.id}
        scope="col"
        role="columnheader"
        data-columna={c.id}
        aria-sort={regla === 0 ? (dir === "asc" ? "ascending" : "descending") : undefined}
        draggable={!fija || fijasEnVigor(ids, estadoCol.fijas).length > 1}
        onDragStart={(e) => {
          setArrastrando(c.id)
          e.dataTransfer.effectAllowed = "move"
          e.dataTransfer.setData("text/plain", c.id)
        }}
        onDragOver={(e) => {
          if (!arrastrando || arrastrando === c.id) return
          e.preventDefault()
          const r = e.currentTarget.getBoundingClientRect()
          setDestino({ id: c.id, lado: e.clientX < r.left + r.width / 2 ? "antes" : "despues" })
        }}
        onDrop={(e) => {
          e.preventDefault()
          if (arrastrando && destino) cambiarColumnas((s) => ({ ...s, orden: llevarColumna(ids, s, arrastrando, destino.id, destino.lado) }))
          setArrastrando(null)
          setDestino(null)
        }}
        onDragEnd={() => {
          setArrastrando(null)
          setDestino(null)
        }}
        className={`group/cab top-0 h-8 bg-muted p-0 text-left align-middle text-xs font-medium text-muted-foreground ${fija ? "sticky z-30" : "sticky z-20"} ${ultimaFija ? "border-r border-border" : ""} ${arrastrando === c.id ? "opacity-50" : ""} ${destino?.id === c.id ? (destino.lado === "antes" ? "border-l-2 border-l-ring" : "border-r-2 border-r-ring") : ""}`}
        style={estiloCelda(c, fija)}
      >
        <div className={`relative flex h-8 items-center gap-0.5 pr-3 pl-2 ${derecha ? "flex-row-reverse pl-1" : ""}`}>
          {c.sinOrden ? (
            <span className="min-w-0 truncate">{c.titulo}</span>
          ) : (
            <button
              type="button"
              className={`flex h-8 min-w-0 items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring ${derecha ? "flex-row-reverse" : ""} ${dir ? "text-foreground" : ""}`}
              title={`Ordenar por ${c.titulo}. Con Mayús, se añade al orden.`}
              aria-label={`Ordenar por ${c.titulo}${dir ? (dir === "asc" ? ", ahora de menor a mayor" : ", ahora de mayor a menor") : ""}`}
              onClick={(e) => cambiarVista((v) => ({ ...v, orden: ordenAlPulsar(v.orden, c.id, e.shiftKey) }))}
            >
              <span className="min-w-0 truncate">{c.titulo}</span>
              {dir ? (
                <span className="flex shrink-0 items-center">
                  {dir === "asc" ? <IconoFlechaArriba /> : <IconoFlechaAbajo />}
                  {vista.orden.length > 1 ? <span className="text-xs tabular-nums">{regla + 1}</span> : null}
                </span>
              ) : null}
            </button>
          )}
          {c.sinFiltro ? null : (
            <button
              type="button"
              className={`flex size-6 shrink-0 items-center justify-center rounded-sm hover:bg-background hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring ${filtrada ? "text-foreground opacity-100" : "opacity-0 group-hover/cab:opacity-100 max-sm:hidden"}`}
              aria-label={`Filtrar ${c.titulo}${filtrada ? " (con filtro)" : ""}`}
              onClick={(e) => abrirFiltroDe(c.id, e.currentTarget)}
            >
              <IconoFiltro />
            </button>
          )}
          <span
            role="separator"
            aria-orientation="vertical"
            aria-label={`Ancho de ${c.titulo}`}
            aria-valuemin={ANCHO_MIN}
            aria-valuemax={ANCHO_MAX}
            aria-valuenow={anchoDe(c)}
            tabIndex={0}
            className="absolute top-0 right-0 h-8 w-3 cursor-col-resize touch-none focus-visible:outline-2 focus-visible:outline-ring"
            onPointerDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
              empezarAncho(c, e.clientX)
            }}
            onDoubleClick={() => restablecerAncho(c.id)}
            onKeyDown={(e) => anchoTeclado(c, e)}
            onDragStart={(e) => e.preventDefault()}
          />
        </div>
      </th>
    )
  }

  const celdaDato = (c: ColumnaTabla<F>, fija: boolean, fila: F, i: number, marcada: boolean) => {
    const valor = c.valor(fila)
    const texto = formatoCelda(c.tipo, c.texto ? c.texto(fila) : valor)
    const contenido = c.celda ? c.celda(fila) : c.negativoEnRojo && esNegativo(c.tipo, valor) ? <Negativo>{texto}</Negativo> : texto
    const ultimaFija = fija && pintadas[i + 1] && !pintadas[i + 1].fija
    return (
      <td
        key={c.id}
        className={`h-8 truncate px-2 align-middle whitespace-nowrap ${alineaDerecha(c.tipo) ? "text-right tabular-nums" : ""} ${fija ? "sticky z-10 bg-background group-hover/fila:bg-muted group-aria-selected/fila:bg-accent" : "relative"} ${ultimaFija ? "border-r border-border" : ""}`}
        style={estiloCelda(c, fija)}
      >
        {i === 0 && marcada ? <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-ring" /> : null}
        {i === 0 && hijas ? conExpansor(fila, contenido) : contenido}
      </td>
    )
  }

  // Chevron de 16 px con zona de 32 x 32 (TA8, TA9); las filas sin hijas llevan su hueco. No propaga el clic (TA18).
  const conExpansor = (fila: F, contenido: ReactNode) => {
    const clave = idFila(fila)
    const abierta = !estrecha && desplegadas.has(clave)
    const nombre = nombreDeFila(fila)
    return (
      <span className="-ml-2 flex min-w-0 items-center">
        {tieneHijas(fila) ? (
          <button
            type="button"
            tabIndex={-1}
            aria-expanded={estrecha ? undefined : abierta}
            aria-haspopup={estrecha ? "dialog" : undefined}
            aria-label={`${abierta ? "Ocultar" : "Ver"} ${nombreHijas} de ${nombre}`}
            data-kit="expansor"
            className="flex size-8 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            onClick={(e) => {
              e.stopPropagation()
              abrirHijas(fila, estrecha || !abierta)
            }}
          >
            <IconoChevron abierto={abierta} />
          </button>
        ) : (
          <span aria-hidden="true" className="size-8 shrink-0" />
        )}
        <span className="min-w-0 truncate">{contenido}</span>
      </span>
    )
  }

  // Fila hija (TA6, TA7, TA11): mismas columnas que el padre, sangrada un nivel, y vacía donde la columna no la pinta.
  const filaHija = (padre: F, hija: H, clavePadre: string) => {
    const idH = hijas!.idHija(hija)
    const marcada = hijas!.seleccionada === idH
    return (
      <tr
        key={`h:${clavePadre}:${idH}`}
        data-hija={idH}
        data-de={clavePadre}
        aria-level={2}
        aria-selected={hijas!.seleccionada === undefined ? undefined : marcada}
        tabIndex={hijas!.alPulsar ? -1 : undefined}
        onClick={hijas!.alPulsar ? () => hijas!.alPulsar!(hija, padre) : undefined}
        onKeyDown={(e) => teclaHija(e, padre, hija)}
        className={`group/fila text-sm hover:bg-muted aria-selected:bg-accent aria-selected:text-accent-foreground ${hijas!.alPulsar ? "cursor-pointer" : ""} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`}
      >
        {pintadas.map((p, i) => {
          const c = p.columna
          const ultimaFija = p.fija && pintadas[i + 1] && !pintadas[i + 1].fija
          const contenido = c.celdaHija ? c.celdaHija(hija, padre) : null
          return (
            <td
              key={c.id}
              className={`h-8 truncate px-2 align-middle whitespace-nowrap ${alineaDerecha(c.tipo) ? "text-right tabular-nums" : ""} ${p.fija ? "sticky z-10 bg-background group-hover/fila:bg-muted group-aria-selected/fila:bg-accent" : "relative"} ${ultimaFija ? "border-r border-border" : ""}`}
              style={estiloCelda(c, p.fija)}
            >
              {i === 0 && marcada ? <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-ring" /> : null}
              {i === 0 ? <span className="block min-w-0 truncate" style={{ paddingLeft: PASO_NIVEL }}>{contenido}</span> : contenido}
            </td>
          )
        })}
        <td aria-hidden="true" />
      </tr>
    )
  }

  const filaDatos = (fila: F, indice: number) => {
    const clave = idFila(fila)
    const elegida = seleccionada === clave
    // Sin detalle propio, pulsar una fila que se despliega la abre o la cierra.
    const conHijas = tieneHijas(fila)
    const alPulsar = alPulsarFila ? () => alPulsarFila(fila) : conHijas ? () => abrirHijas(fila, estrecha || !desplegadas.has(clave)) : undefined
    const enfocable = Boolean(alPulsarFila || hijas)
    const abierta = conHijas && !estrecha && desplegadas.has(clave)
    const hijaAbierta = hijas?.seleccionada
    const marcada = elegida || (hijas !== undefined && hijaAbierta != null && !abierta && hijas.de(fila).some((h) => hijas.idHija(h) === hijaAbierta))
    // Siempre dentro del mismo Fragment: así la fila no se monta de nuevo al desplegarse y no pierde el foco.
    const filaPadre = (
      <tr
        data-fila={clave}
        aria-selected={alPulsarFila || hijaAbierta !== undefined ? marcada : undefined}
        aria-level={hijas ? 1 : undefined}
        aria-expanded={conHijas && !estrecha ? abierta : undefined}
        tabIndex={enfocable ? (elegida || (!seleccionada && indice === 0) ? 0 : -1) : undefined}
        onClick={alPulsar}
        onKeyDown={(e) => teclaFila(e, fila)}
        className={`group/fila text-sm ${alPulsar ? "cursor-pointer" : ""} hover:bg-muted aria-selected:bg-accent aria-selected:text-accent-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`}
      >
        {pintadas.map((p, i) => celdaDato(p.columna, p.fija, fila, i, marcada))}
        <td aria-hidden="true" />
      </tr>
    )
    return (
      <Fragment key={clave}>
        {filaPadre}
        {abierta && hijas ? hijas.de(fila).map((h) => filaHija(fila, h, clave)) : null}
      </Fragment>
    )
  }

  const textoTotal = (c: ColumnaTabla<F>, v: number | null) => (v === null ? "" : c.formatoTotal ? c.formatoTotal(v) : formatoCelda(c.tipo, v))
  const celdaDeTotal = (c: ColumnaTabla<F>, v: number | null, filasTotal: readonly F[]): ReactNode => {
    if (c.celdaTotal) return c.celdaTotal(v, filasTotal)
    const texto = textoTotal(c, v)
    return c.negativoEnRojo && esNegativo(c.tipo, v) ? <Negativo>{texto}</Negativo> : texto
  }

  const filaGrupo = (clave: string, filasGrupo: F[]) => {
    const abierto = !plegados.has(clave)
    const sub = calcularTotales(filasGrupo, columnas)
    const tramo = primeraTotal === -1 ? pintadas.length : Math.max(1, primeraTotal)
    const alternar = () => cambiarVista((v) => ({ ...v, plegados: abierto ? [...v.plegados, clave] : v.plegados.filter((x) => x !== clave) }))
    return (
      <tr key={`g:${clave}`} data-grupo={clave} className="text-sm">
        <th
          scope="rowgroup"
          colSpan={tramo}
          className="sticky top-8 left-0 z-20 h-8 bg-muted px-1 text-left font-medium"
        >
          <button
            type="button"
            aria-expanded={abierto}
            aria-label={`${abierto ? "Ocultar" : "Ver"} ${clave}`}
            onClick={alternar}
            className="flex h-8 max-w-full items-center gap-1 rounded-sm px-1 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <IconoChevron abierto={abierto} />
            <span className="truncate">{clave}</span>
            <span className="shrink-0 font-normal text-muted-foreground tabular-nums">{filasGrupo.length}</span>
          </button>
        </th>
        {pintadas.slice(tramo).map((p) => (
          <td key={p.columna.id} className={`sticky top-8 z-10 h-8 bg-muted px-2 font-medium whitespace-nowrap ${alineaDerecha(p.columna.tipo) ? "text-right tabular-nums" : ""}`}>
            {p.columna.total ? celdaDeTotal(p.columna, sub[p.columna.id] ?? null, filasGrupo) : null}
          </td>
        ))}
        <td aria-hidden="true" className="sticky top-8 bg-muted" />
      </tr>
    )
  }

  // ---- Cuerpo ----

  let cuerpo: ReactNode
  const filaMensaje = (contenido: ReactNode) => (
    <tr>
      <td colSpan={numColumnas} className="px-3 py-6 align-top">
        <div className="sticky left-3 max-w-md text-sm">{contenido}</div>
      </td>
    </tr>
  )
  if (cargando && filas.length === 0) {
    cuerpo = Array.from({ length: 8 }, (_, i) => (
      <tr key={`e${i}`} aria-hidden="true">
        {pintadas.map((p) => (
          <td key={p.columna.id} className="h-8 px-2">
            <div className="h-3 w-3/4 rounded-sm bg-muted" />
          </td>
        ))}
        <td />
      </tr>
    ))
  } else if (error && filas.length === 0) {
    cuerpo = filaMensaje(
      <div role="alert" className="flex flex-col items-start gap-2">
        <p className="flex items-center gap-1.5 font-medium text-destructive">
          <IconoAviso />
          {error}
        </p>
        <p className="text-muted-foreground">Comprueba la conexión y vuelve a intentarlo.</p>
        {alReintentar ? (
          <button type="button" className={claseBoton} onClick={alReintentar}>
            Reintentar
          </button>
        ) : null}
      </div>,
    )
  } else if (filas.length === 0) {
    cuerpo = filaMensaje(
      <div className="flex flex-col items-start gap-2">
        <p className="font-medium">{vacio?.titulo ?? `Todavía no hay ${nombrePlural}`}</p>
        {vacio?.texto ? <p className="text-muted-foreground">{vacio.texto}</p> : null}
        {vacio?.accion}
      </div>,
    )
  } else if (resultado.length === 0) {
    cuerpo = filaMensaje(
      <div className="flex flex-col items-start gap-2">
        <p className="font-medium">No hay {nombrePlural} con esos filtros</p>
        <button type="button" className={claseBoton} onClick={quitarFiltros}>
          Quitar filtros
        </button>
      </div>,
    )
  } else if (grupos) {
    let quedan = limite
    cuerpo = grupos.map((g) => {
      if (quedan <= 0) return null
      const abierto = !plegados.has(g.clave)
      const mostrar = abierto ? g.filas.slice(0, quedan) : []
      quedan -= Math.max(1, mostrar.length)
      return (
        <Fragment key={g.clave}>
          {filaGrupo(g.clave, g.filas)}
          {mostrar.map((f, i) => filaDatos(f, i))}
        </Fragment>
      )
    })
  } else {
    cuerpo = resultado.slice(0, limite).map((f, i) => filaDatos(f, i))
  }

  const menuEstrecho = anchoCaja > 0 && anchoCaja < ANCHO_ESTRECHO
  // Panel de las hijas en el móvil: la fila abierta (si sigue en la vista) y las columnas que pintan algo en la hija.
  const panelAbierto = panelDe === null ? undefined : resultado.find((f) => idFila(f) === panelDe)
  const columnasHija = visiblesUsuario.filter((c) => c.celdaHija)

  return (
    // «isolate»: las capas de las celdas fijas (z-20 y z-30) quedan dentro de la tabla y nunca tapan la cabecera
    // de la app al bajar. Los desplegables salen en un portal, así que no les afecta.
    <section aria-label={titulo} data-kit="tabla" data-tabla={id} className="isolate flex min-w-0 flex-col gap-2">
      {/* Barra en una línea (compacta): buscar, filtros, orden, grupos, columnas y exportar. En el móvil, lo que
          añade la app (acciones) baja a una segunda línea para que nada se salga. */}
      <div className="flex min-w-0 items-center gap-1.5 max-sm:flex-wrap">
        <label htmlFor={idBuscar} className="sr-only">
          Buscar en {titulo.toLowerCase()}
        </label>
        <div className="relative min-w-24 flex-1 sm:max-w-64">
          <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-muted-foreground">
            <IconoBuscar />
          </span>
          <input
            id={idBuscar}
            type="search"
            placeholder="Buscar"
            value={vista.busqueda}
            onChange={(e) => {
              const busqueda = e.target.value
              cambiarVista((v) => ({ ...v, busqueda }))
            }}
            className={`${claseCampo} pl-7`}
          />
        </div>
        <button
          ref={menuFiltros.boton}
          type="button"
          aria-expanded={menuFiltros.abierto && !anclaFiltroEsCabecera(anclaFiltro.current, menuFiltros.boton.current)}
          aria-label={`Filtros${activos.length ? ` (${activos.length})` : ""}`}
          className={`${claseBoton} ${activos.length ? claseBotonActivo : ""}`}
          onClick={() => {
            anclaFiltro.current = menuFiltros.boton.current
            setFiltroAbierto(null)
            menuFiltros.setAbierto((a) => !a)
          }}
        >
          <IconoFiltro />
          <span className={menuEstrecho ? "sr-only" : ""}>Filtros</span>
          {activos.length ? <span className="tabular-nums">{activos.length}</span> : null}
        </button>
        <button ref={menuOrden.boton} type="button" aria-expanded={menuOrden.abierto} aria-label={`Ordenar${vista.orden.length ? ` (${vista.orden.length})` : ""}`} className={`${claseBoton} ${vista.orden.length ? claseBotonActivo : ""}`} onClick={() => menuOrden.setAbierto((a) => !a)}>
          <IconoOrdenar />
          <span className={menuEstrecho ? "sr-only" : ""}>Ordenar</span>
          {vista.orden.length ? <span className="tabular-nums">{vista.orden.length}</span> : null}
        </button>
        <button ref={menuGrupo.boton} type="button" aria-expanded={menuGrupo.abierto} aria-label={`Agrupar${columnaGrupo ? ` por ${columnaGrupo.titulo}` : ""}`} className={`${claseBoton} ${columnaGrupo ? claseBotonActivo : ""}`} onClick={() => menuGrupo.setAbierto((a) => !a)}>
          <IconoAgrupar />
          <span className={menuEstrecho ? "sr-only" : ""}>Agrupar</span>
        </button>
        <button
          ref={menuColumnas.boton}
          type="button"
          aria-expanded={menuColumnas.abierto}
          aria-label={`Columnas, ${visiblesUsuario.length} de ${columnas.length} visibles`}
          className={`${claseBoton} ${cambiosColumnas ? claseBotonActivo : ""}`}
          onClick={() => menuColumnas.setAbierto((a) => !a)}
        >
          <IconoColumnas />
          <span className={menuEstrecho ? "sr-only" : ""}>Columnas</span>
          <span className={menuEstrecho ? "sr-only" : "text-muted-foreground tabular-nums"}>
            {visiblesUsuario.length}/{columnas.length}
          </span>
        </button>
        {exportable ? (
          <button
            ref={menuExportar.boton}
            type="button"
            aria-expanded={menuExportar.abierto}
            aria-label="Exportar"
            title="Exportar lo que se ve"
            className={claseBoton}
            disabled={resultado.length === 0}
            onClick={() => menuExportar.setAbierto((a) => !a)}
          >
            <IconoExportar />
            <span className={menuEstrecho ? "sr-only" : ""}>Exportar</span>
          </button>
        ) : null}
        {acciones ? <div data-kit="tabla-acciones" className="ml-auto flex shrink-0 items-center gap-1.5 max-sm:ml-0 max-sm:w-full">{acciones}</div> : null}
      </div>

      {activos.length > 0 || cambiosVista ? (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm">
          {activos.map(({ columna, filtro }) => (
            <span key={columna.id} data-chip={columna.id} className="inline-flex h-7 max-w-full items-center gap-1 rounded-md border border-border bg-muted pr-0.5 pl-2 max-sm:h-8">
              <button type="button" className="min-w-0 truncate hover:underline" onClick={(e) => abrirFiltroDe(columna.id, e.currentTarget)}>
                <span className="font-medium">{columna.titulo}:</span> {textoFiltro(filtro)}
              </button>
              <button type="button" aria-label={`Quitar el filtro de ${columna.titulo}`} className="flex size-6 shrink-0 items-center justify-center rounded-sm hover:bg-background" onClick={() => ponerFiltro(columna.id, filtroVacio(columna.tipo))}>
                <IconoCerrar />
              </button>
            </span>
          ))}
          {activos.length > 0 ? (
            <button type="button" className="h-7 rounded-md px-1.5 text-muted-foreground hover:text-foreground hover:underline" onClick={quitarFiltros}>
              Quitar filtros
            </button>
          ) : null}
          {cambiosVista ? (
            <button type="button" className="ml-auto h-7 rounded-md px-1.5 text-muted-foreground hover:text-foreground hover:underline" onClick={() => cambiarVista(() => fabricaVista)}>
              Restablecer vista
            </button>
          ) : null}
        </div>
      ) : null}

      <div
        ref={caja}
        data-kit="tabla-scroll"
        className="relative min-h-0 overflow-auto rounded-md border border-border bg-background"
        style={{ maxHeight: altoMax ?? undefined, scrollPaddingTop: ALTO_FILA * (grupos ? 2 : 1), scrollPaddingLeft: Object.values(izquierdas).length ? anchoTotalFijas(pintadas, anchoDe) : undefined }}
        aria-busy={cargando || undefined}
      >
        <table className="w-full table-fixed border-separate border-spacing-0" style={{ minWidth: anchoTotal }} aria-label={titulo} aria-rowcount={hijas ? undefined : resultado.length + 1} role={hijas ? "treegrid" : undefined}>
          <colgroup>
            {pintadas.map((p) => (
              <col key={p.columna.id} style={{ width: anchoDe(p.columna) }} />
            ))}
            <col />
          </colgroup>
          <thead>
            <tr>
              {pintadas.map((p, i) => cabecera(p.columna, p.fija, i))}
              <th aria-hidden="true" className="sticky top-0 z-20 bg-muted" />
            </tr>
          </thead>
          <tbody>
            {cuerpo}
            {resultado.length > 0 && (limite < resultado.length || hayMas) ? (
              <tr ref={centinela} aria-hidden="true">
                <td colSpan={numColumnas} className="h-8 px-2 text-sm text-muted-foreground">
                  <span className="sticky left-2">{cargandoMas ? "Cargando más…" : ""}</span>
                </td>
              </tr>
            ) : null}
          </tbody>
          {hayTotales && resultado.length > 0 ? (
            <tfoot>
              <tr className="text-sm font-medium">
                {pintadas.map((p, i) => (
                  <td
                    key={p.columna.id}
                    className={`sticky bottom-0 h-8 truncate border-t border-border bg-muted px-2 whitespace-nowrap ${alineaDerecha(p.columna.tipo) ? "text-right tabular-nums" : ""} ${p.fija ? "z-30" : "z-20"}`}
                    style={estiloCelda(p.columna, p.fija)}
                  >
                    {i === 0 ? `Total (${resultado.length})` : p.columna.total ? (
                      <>
                        {p.columna.total === "media" ? <span className="mr-1 font-normal text-muted-foreground">media</span> : null}
                        {celdaDeTotal(p.columna, totales[p.columna.id] ?? null, resultado)}
                      </>
                    ) : null}
                  </td>
                ))}
                <td aria-hidden="true" className="sticky bottom-0 border-t border-border bg-muted" />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>

      {panelAbierto && hijas ? (
        <PanelHijas
          titulo={`${nombreHijas.charAt(0).toUpperCase()}${nombreHijas.slice(1)} de ${nombreDeFila(panelAbierto)}`}
          alCerrar={() => setPanelDe(null)}
          hijas={hijas.de(panelAbierto).map((h) => {
            const [primera, ...resto] = columnasHija
            const alPulsar = hijas.alPulsar
            return {
              id: hijas.idHija(h),
              nombre: primera?.celdaHija ? primera.celdaHija(h, panelAbierto) : hijas.idHija(h),
              alAbrir: alPulsar ? () => alPulsar(h, panelAbierto) : undefined,
              campos: resto.map((c) => ({ id: c.id, titulo: c.titulo, derecha: alineaDerecha(c.tipo), contenido: c.celdaHija!(h, panelAbierto) })),
            }
          })}
        />
      ) : null}

      {/* ---- Menús ---- */}
      <Desplegable
        abierto={menuFiltros.abierto}
        ancla={anclaFiltro}
        alCerrar={(foco) => {
          menuFiltros.setAbierto(false)
          if (foco) requestAnimationFrame(() => anclaFiltro.current?.focus())
        }}
        titulo={filtroAbierto ? `Filtrar ${columnas.find((c) => c.id === filtroAbierto)?.titulo ?? ""}` : "Filtros"}
      >
        {filtroAbierto ? (
          <EditorFiltro
            columna={columnas.find((c) => c.id === filtroAbierto)!}
            filas={filas}
            filtro={vista.filtros[filtroAbierto]}
            alCambiar={(f) => ponerFiltro(filtroAbierto, f)}
            alVolver={anclaFiltroEsCabecera(anclaFiltro.current, menuFiltros.boton.current) ? undefined : () => setFiltroAbierto(null)}
          />
        ) : (
          <ul className="flex flex-col">
            {columnas
              .filter((c) => !c.sinFiltro)
              .map((c) => {
                const f = vista.filtros[c.id]
                return (
                  <li key={c.id}>
                    <button type="button" className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring max-sm:h-11" onClick={() => setFiltroAbierto(c.id)}>
                      <span className="min-w-0 flex-1 truncate">{c.titulo}</span>
                      {filtroActivo(f) ? <span className="max-w-40 truncate text-xs text-muted-foreground">{textoFiltro(f!)}</span> : null}
                    </button>
                  </li>
                )
              })}
          </ul>
        )}
      </Desplegable>

      <Desplegable abierto={menuOrden.abierto} ancla={menuOrden.boton} alCerrar={menuOrden.cerrar} titulo="Ordenar">
        <MenuOrden columnas={columnas.filter((c) => !c.sinOrden)} orden={vista.orden} alCambiar={(orden) => cambiarVista((v) => ({ ...v, orden }))} />
      </Desplegable>

      <Desplegable abierto={menuGrupo.abierto} ancla={menuGrupo.boton} alCerrar={menuGrupo.cerrar} titulo="Agrupar por" ancho={260}>
        <div role="radiogroup" aria-label="Agrupar por" className="flex flex-col">
          {[{ id: null as string | null, titulo: "Sin agrupar" }, ...columnas.filter(esAgrupable).map((c) => ({ id: c.id as string | null, titulo: c.titulo }))].map((op) => (
            <label key={op.id ?? "-"} className="flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm hover:bg-muted max-sm:h-11">
              <input type="radio" name={`${id}-grupo`} checked={vista.grupo === op.id} onChange={() => cambiarVista((v) => ({ ...v, grupo: op.id, plegados: [] }))} className="accent-primary" />
              {op.titulo}
            </label>
          ))}
        </div>
      </Desplegable>

      <Desplegable abierto={menuExportar.abierto} ancla={menuExportar.boton} alCerrar={menuExportar.cerrar} titulo="Exportar lo que se ve" ancho={280}>
        <div className="flex flex-col pb-1" data-menu-exportar>
          <p className="px-2 pb-1 text-xs text-muted-foreground">Las columnas que se ven, en su orden, con los filtros, la búsqueda, el orden y los grupos.</p>
          <button type="button" className={`${claseBotonPlano} h-8 justify-start px-2 text-sm max-sm:h-11`} onClick={() => exportar("csv")}>
            Exportar CSV
          </button>
          <button type="button" className={`${claseBotonPlano} h-8 justify-start px-2 text-sm max-sm:h-11`} onClick={() => exportar("excel")}>
            Exportar a Excel
          </button>
        </div>
      </Desplegable>

      <Desplegable abierto={menuColumnas.abierto} ancla={menuColumnas.boton} alCerrar={menuColumnas.cerrar} titulo="Columnas">
        <MenuColumnas
          columnas={columnas}
          estado={estadoCol}
          quitadas={quitadas}
          alCambiar={cambiarColumnas}
          cambios={cambiosColumnas}
          alRestablecer={() => cambiarColumnas(() => ({ ...COLUMNAS_VACIAS, ocultas: [...ocultasFabrica], fijas: [...fijasFabrica] }))}
        />
      </Desplegable>
    </section>
  )
}

const anclaFiltroEsCabecera = (ancla: HTMLElement | null, botonBarra: HTMLElement | null) => !!ancla && ancla !== botonBarra

function anchoTotalFijas<F>(pintadas: { columna: ColumnaTabla<F>; fija: boolean }[], anchoDe: (c: ColumnaTabla<F>) => number) {
  return pintadas.filter((p) => p.fija).reduce((s, p) => s + anchoDe(p.columna), 0)
}

// ---- Editor de un filtro (TA23) ----

function EditorFiltro<F>({ columna, filas, filtro, alCambiar, alVolver }: { columna: ColumnaTabla<F>; filas: readonly F[]; filtro: FiltroColumna | undefined; alCambiar: (f: FiltroColumna) => void; alVolver?: () => void }) {
  const f = filtro ?? filtroVacio(columna.tipo)
  const idA = useId()
  const idB = useId()
  const numero = (t: string) => {
    const n = Number(t.replace(/\./g, "").replace(",", "."))
    return t.trim() === "" || Number.isNaN(n) ? null : n
  }
  return (
    <div className="flex flex-col gap-2 px-2 pb-2">
      {f.tipo === "texto" ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={idA} className="text-sm">
            Contiene
          </label>
          <input id={idA} data-autofoco type="text" className={claseCampo} value={f.texto} onChange={(e) => alCambiar({ tipo: "texto", texto: e.target.value })} />
        </div>
      ) : null}
      {f.tipo === "numero" ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={idA} className="text-sm">
              Desde
            </label>
            <input id={idA} data-autofoco type="text" inputMode="decimal" className={claseCampo} defaultValue={f.min ?? ""} onChange={(e) => alCambiar({ ...f, min: numero(e.target.value) })} />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={idB} className="text-sm">
              Hasta
            </label>
            <input id={idB} type="text" inputMode="decimal" className={claseCampo} defaultValue={f.max ?? ""} onChange={(e) => alCambiar({ ...f, max: numero(e.target.value) })} />
          </div>
        </div>
      ) : null}
      {f.tipo === "fecha" ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={idA} className="text-sm">
              Desde
            </label>
            <input id={idA} data-autofoco type="date" className={claseCampo} value={f.desde ?? ""} onChange={(e) => alCambiar({ ...f, desde: e.target.value || null })} />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={idB} className="text-sm">
              Hasta
            </label>
            <input id={idB} type="date" className={claseCampo} value={f.hasta ?? ""} onChange={(e) => alCambiar({ ...f, hasta: e.target.value || null })} />
          </div>
        </div>
      ) : null}
      {f.tipo === "lista" ? (
        <fieldset className="flex flex-col">
          <legend className="sr-only">Opciones de {columna.titulo}</legend>
          {opcionesDeColumna(columna, filas).map((op, i) => (
            <label key={op} className="flex h-8 cursor-pointer items-center gap-2 rounded-sm px-1 text-sm hover:bg-muted max-sm:h-11">
              <input
                type="checkbox"
                data-autofoco={i === 0 ? true : undefined}
                className="accent-primary"
                checked={f.valores.includes(op)}
                onChange={(e) => alCambiar({ tipo: "lista", valores: e.target.checked ? [...f.valores, op] : f.valores.filter((v) => v !== op) })}
              />
              <span className="truncate">{op}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      <div className="flex items-center justify-between gap-2">
        {alVolver ? (
          <button type="button" className={claseBotonPlano} onClick={alVolver}>
            Todos los filtros
          </button>
        ) : (
          <span />
        )}
        {filtroActivo(f) ? (
          <button type="button" className={claseBotonPlano} onClick={() => alCambiar(filtroVacio(columna.tipo))}>
            Quitar filtro
          </button>
        ) : null}
      </div>
    </div>
  )
}

// ---- Menú «Ordenar» (TA22) ----

function MenuOrden<F>({ columnas, orden, alCambiar }: { columnas: readonly ColumnaTabla<F>[]; orden: { id: string; dir: Direccion }[]; alCambiar: (o: { id: string; dir: Direccion }[]) => void }) {
  const libres = columnas.filter((c) => !orden.some((r) => r.id === c.id))
  return (
    <div className="flex flex-col gap-1 px-2 pb-2">
      {orden.length === 0 ? <p className="py-1 text-sm text-muted-foreground">Sin orden. Pulsa una cabecera o añade una columna.</p> : null}
      {orden.map((r, i) => (
        <div key={r.id} className="flex items-center gap-1">
          <span className="w-12 shrink-0 text-xs text-muted-foreground">{i === 0 ? "Por" : "Después"}</span>
          <select
            aria-label={`Columna ${i + 1} del orden`}
            className={`${claseCampo} flex-1`}
            value={r.id}
            onChange={(e) => alCambiar(orden.map((x, k) => (k === i ? { ...x, id: e.target.value } : x)))}
          >
            {columnas
              .filter((c) => c.id === r.id || !orden.some((x) => x.id === c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titulo}
                </option>
              ))}
          </select>
          <select aria-label={`Sentido de la columna ${i + 1}`} className={`${claseCampo} w-28 shrink-0`} value={r.dir} onChange={(e) => alCambiar(orden.map((x, k) => (k === i ? { ...x, dir: e.target.value as Direccion } : x)))}>
            <option value="asc">A a Z, 1 a 9</option>
            <option value="desc">Z a A, 9 a 1</option>
          </select>
          <button type="button" aria-label={`Quitar ${columnas.find((c) => c.id === r.id)?.titulo ?? ""} del orden`} className={claseBotonPlano} onClick={() => alCambiar(orden.filter((_, k) => k !== i))}>
            <IconoCerrar />
          </button>
        </div>
      ))}
      <div className="flex items-center justify-between gap-2 pt-1">
        {orden.length < MAX_ORDEN && libres.length > 0 ? (
          <button type="button" className={claseBotonPlano} onClick={() => alCambiar([...orden, { id: libres[0].id, dir: "asc" }])}>
            <IconoMas />
            Añadir columna al orden
          </button>
        ) : (
          <span />
        )}
        {orden.length > 0 ? (
          <button type="button" className={claseBotonPlano} onClick={() => alCambiar([])}>
            Quitar orden
          </button>
        ) : null}
      </div>
    </div>
  )
}

// ---- Menú «Columnas» (TA13, TA25, TA26, TA30) ----

function MenuColumnas<F>({
  columnas,
  estado,
  quitadas,
  alCambiar,
  cambios,
  alRestablecer,
}: {
  columnas: readonly ColumnaTabla<F>[]
  estado: typeof COLUMNAS_VACIAS
  quitadas: ReadonlySet<string>
  alCambiar: (f: (c: typeof COLUMNAS_VACIAS) => typeof COLUMNAS_VACIAS) => void
  cambios: boolean
  alRestablecer: () => void
}) {
  const ids = columnas.map((c) => c.id)
  const enOrden = columnasAPintar(columnas, { ...estado, ocultas: [] })
  const porId = new Map(columnas.map((c) => [c.id, c]))
  const fijas = new Set(fijasEnVigor(ids, estado.fijas))
  const ocultas = new Set(estado.ocultas)
  const orden = idsEnOrden(ids, estado.orden)
  return (
    <div className="flex flex-col pb-1">
      <ul className="flex flex-col">
        {enOrden.map(({ columna: { id } }) => {
          const c = porId.get(id)!
          const fija = fijas.has(id)
          const primera = id === ids[0]
          const mismos = orden.filter((x) => fijas.has(x) === fija)
          const pos = mismos.indexOf(id)
          return (
            <li key={id} data-menu-columna={id} className="flex h-8 items-center gap-1 rounded-sm px-1 hover:bg-muted max-sm:h-11">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="accent-primary"
                  checked={fija || !ocultas.has(id)}
                  disabled={fija}
                  title={fija ? "Una columna fija no se oculta" : undefined}
                  onChange={(e) => alCambiar((s) => ({ ...s, ocultas: e.target.checked ? s.ocultas.filter((x) => x !== id) : [...s.ocultas, id] }))}
                />
                <span className="truncate">{c.titulo}</span>
                {quitadas.has(id) ? <span className="shrink-0 text-xs text-muted-foreground">(no cabe)</span> : null}
              </label>
              <button
                type="button"
                className={claseBotonPlano}
                disabled={primera || (!fija && fijas.size >= MAX_FIJAS)}
                aria-pressed={fija}
                aria-label={primera ? `${c.titulo} va siempre fija` : fija ? `Soltar ${c.titulo}` : `Fijar ${c.titulo} a la izquierda`}
                title={primera ? "La primera columna va siempre fija" : !fija && fijas.size >= MAX_FIJAS ? "Como mucho, tres columnas fijas" : undefined}
                onClick={() => alCambiar((s) => ({ ...s, fijas: alternarFija(ids, s, id), ocultas: s.ocultas.filter((x) => x !== id) }))}
              >
                <IconoChincheta suelta={!fija} />
              </button>
              <button type="button" className={claseBotonPlano} disabled={pos <= 0} aria-label={`Subir ${c.titulo}`} onClick={() => alCambiar((s) => ({ ...s, orden: moverColumna(ids, s, id, -1) }))}>
                <IconoFlechaArriba />
              </button>
              <button type="button" className={claseBotonPlano} disabled={pos === -1 || pos >= mismos.length - 1} aria-label={`Bajar ${c.titulo}`} onClick={() => alCambiar((s) => ({ ...s, orden: moverColumna(ids, s, id, 1) }))}>
                <IconoFlechaAbajo />
              </button>
            </li>
          )
        })}
      </ul>
      {cambios ? (
        <div className="px-1 pt-1">
          <button type="button" className={`${claseBoton} w-full justify-center`} onClick={alRestablecer}>
            Restablecer columnas
          </button>
        </div>
      ) : null}
    </div>
  )
}
