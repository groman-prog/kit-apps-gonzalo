// Tabla común (GRL-837). Lógica pura, sin pantalla: ordenar por varias columnas, filtrar por columna, buscar,
// agrupar, totales al pie y el estado de las columnas (anchos, visibles, fijas y orden). Parte de la tabla de
// Compras de Core Arrebola (GRL-452, GRL-566) y de las reglas TA13 a TA31 de docs/guia.md.

/** Tipo de la columna: decide cómo se ordena, qué filtro lleva, cómo se alinea y cómo se exporta. */
export type TipoColumna = "texto" | "numero" | "importe" | "fecha" | "lista"

/** Valor de una celda para ordenar, filtrar y exportar. Fecha: ISO (`aaaa-mm-dd`, o con hora). Lista: una o varias opciones. */
export type ValorCelda = string | number | boolean | null | undefined | readonly string[]

export type Total = "suma" | "media"

export type ColumnaLogica<F> = {
  id: string
  /** Nombre de la columna en la cabecera, los menús, los chips y la exportación. */
  titulo: string
  tipo: TipoColumna
  valor: (fila: F) => ValorCelda
  /** Texto que se busca y que se ve, si no es el valor tal cual (por ejemplo, un nombre en vez de un id). */
  texto?: (fila: F) => string
  /** Lista cerrada: las opciones en su orden. Si falta, salen de las filas, de la A a la Z. */
  opciones?: readonly string[]
  /** Suma o media al pie, de lo filtrado (TA27). Una función da totales propios (por ejemplo, una media ponderada). */
  total?: Total | ((filas: readonly F[]) => number | null)
  sinOrden?: boolean
  sinFiltro?: boolean
  /** Se puede agrupar por ella (TA20). De fábrica: las de tipo lista y texto. */
  agrupable?: boolean
  /** No sale en la exportación (por ejemplo, una columna de acciones). */
  sinExportar?: boolean
}

export type FiltroColumna =
  | { tipo: "texto"; texto: string }
  | { tipo: "fecha"; desde: string | null; hasta: string | null }
  | { tipo: "numero"; min: number | null; max: number | null }
  | { tipo: "lista"; valores: string[] }

export type Direccion = "asc" | "desc"
export type ReglaOrden = { id: string; dir: Direccion }

/** Lo que se restablece con «Restablecer vista» (TA30). */
export type EstadoVista = {
  orden: ReglaOrden[]
  filtros: Record<string, FiltroColumna>
  busqueda: string
  grupo: string | null
  plegados: string[]
}

/** Lo que se restablece con «Restablecer columnas» (TA30). `orden` vacío es el de fábrica. */
export type EstadoColumnas = {
  anchos: Record<string, number>
  ocultas: string[]
  /** Columnas fijas además de la primera, que va siempre fija: las de fábrica (GRL-1000) o las que elija la persona. */
  fijas: string[]
  orden: string[]
}

export const MAX_ORDEN = 3
export const MAX_FIJAS = 3
/** Lo que queda libre a la derecha de las columnas pegadas para ver el resto al desplazar (TA13): 120 px o un cuarto de la caja. */
export const HUECO_LIBRE = 120
export const PARTE_LIBRE = 0.25
export const ANCHO_MIN = 48
export const ANCHO_MAX = 480
export const OPCION_VACIA = "Sin dato"

export const VISTA_VACIA: EstadoVista = { orden: [], filtros: {}, busqueda: "", grupo: null, plegados: [] }
export const COLUMNAS_VACIAS: EstadoColumnas = { anchos: {}, ocultas: [], fijas: [], orden: [] }

/** Minúsculas y sin tildes, para buscar «contiene». */
export function normalizarTexto(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
}

const comparadorTexto = new Intl.Collator("es", { sensitivity: "base", numeric: true })

export const esVacio = (v: ValorCelda): boolean =>
  v === null ||
  v === undefined ||
  (typeof v === "string" && v.trim() === "") ||
  (typeof v === "number" && Number.isNaN(v)) ||
  (Array.isArray(v) && v.length === 0)

const comoTexto = (v: ValorCelda): string => (Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Sí" : "No") : String(v ?? ""))

/** El día de una fecha. Con hora, el día en hora de Madrid, que es el que se ve en pantalla. */
export const diaDeFecha = (v: ValorCelda): string => {
  if (typeof v !== "string") return ""
  if (v.length <= 10) return v
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? v.slice(0, 10) : d.toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" })
}

const esNumerica = (tipo: TipoColumna) => tipo === "numero" || tipo === "importe"
const tipoFiltro = (tipo: TipoColumna): FiltroColumna["tipo"] => (tipo === "importe" ? "numero" : tipo)

function compararLlenos(tipo: TipoColumna, a: ValorCelda, b: ValorCelda): number {
  if (esNumerica(tipo) && typeof a === "number" && typeof b === "number") return a - b
  if (tipo === "fecha") {
    const fa = typeof a === "string" ? a : ""
    const fb = typeof b === "string" ? b : ""
    return fa < fb ? -1 : fa > fb ? 1 : 0
  }
  return comparadorTexto.compare(comoTexto(a), comoTexto(b))
}

/** Compara dos valores; los vacíos van siempre al final, también en descendente. */
export function compararValores(tipo: TipoColumna, a: ValorCelda, b: ValorCelda, dir: Direccion): number {
  const va = esVacio(a)
  const vb = esVacio(b)
  if (va || vb) return va === vb ? 0 : va ? 1 : -1
  return (dir === "asc" ? 1 : -1) * compararLlenos(tipo, a, b)
}

/**
 * Ordena por varias columnas (TA22): la primera regla manda y las siguientes desempatan. A igualdad, se conserva
 * el orden de entrada.
 */
export function ordenarFilas<F>(filas: readonly F[], columnas: readonly ColumnaLogica<F>[], orden: readonly ReglaOrden[]): F[] {
  const reglas = orden.flatMap((r) => {
    const columna = columnas.find((c) => c.id === r.id && !c.sinOrden)
    return columna ? [{ columna, dir: r.dir }] : []
  })
  if (reglas.length === 0) return [...filas]
  return filas
    .map((fila, i) => ({ fila, i, v: reglas.map((r) => r.columna.valor(fila)) }))
    .sort((x, y) => {
      for (let k = 0; k < reglas.length; k++) {
        const c = compararValores(reglas[k].columna.tipo, x.v[k], y.v[k], reglas[k].dir)
        if (c !== 0) return c
      }
      return x.i - y.i
    })
    .map((x) => x.fila)
}

/**
 * Pulsar la cabecera (TA22). Sin Mayús: solo esa columna, ascendente, descendente y sin orden. Con Mayús: se añade
 * como regla siguiente (hasta tres), o cambia de sentido, o sale si ya estaba en descendente.
 */
export function ordenAlPulsar(actual: readonly ReglaOrden[], id: string, conMayus: boolean): ReglaOrden[] {
  const i = actual.findIndex((r) => r.id === id)
  const siguiente = (r: ReglaOrden | undefined): ReglaOrden | null => (!r ? { id, dir: "asc" } : r.dir === "asc" ? { id, dir: "desc" } : null)
  if (!conMayus) {
    const solo = actual.length === 1 ? actual[0] : undefined
    const nueva = siguiente(solo?.id === id ? solo : undefined)
    return nueva ? [nueva] : []
  }
  if (i === -1) return actual.length >= MAX_ORDEN ? [...actual] : [...actual, { id, dir: "asc" }]
  const nueva = siguiente(actual[i])
  return nueva ? actual.map((r, k) => (k === i ? nueva : r)) : actual.filter((_, k) => k !== i)
}

/** Opciones de una lista en este valor; la celda vacía es `OPCION_VACIA`. */
export function opcionesDeValor(v: ValorCelda): string[] {
  if (esVacio(v)) return [OPCION_VACIA]
  return Array.isArray(v) ? v.map(String) : [comoTexto(v)]
}

export function filtroActivo(f: FiltroColumna | undefined): boolean {
  if (!f) return false
  switch (f.tipo) {
    case "texto":
      return f.texto.trim() !== ""
    case "fecha":
      return f.desde !== null || f.hasta !== null
    case "numero":
      return f.min !== null || f.max !== null
    case "lista":
      return f.valores.length > 0
  }
}

/** ¿Cumple el valor el filtro? Un filtro sin nada no filtra. */
export function cumpleFiltro(v: ValorCelda, filtro: FiltroColumna, texto?: string): boolean {
  if (!filtroActivo(filtro)) return true
  switch (filtro.tipo) {
    case "texto": {
      const t = texto ?? comoTexto(v)
      return t.trim() !== "" && normalizarTexto(t).includes(normalizarTexto(filtro.texto))
    }
    case "fecha": {
      if (esVacio(v)) return false
      const f = diaDeFecha(v)
      return (filtro.desde === null || f >= filtro.desde) && (filtro.hasta === null || f <= filtro.hasta)
    }
    case "numero":
      if (typeof v !== "number" || Number.isNaN(v)) return false
      return (filtro.min === null || v >= filtro.min) && (filtro.max === null || v <= filtro.max)
    case "lista": {
      const elegidas = new Set(filtro.valores)
      return opcionesDeValor(v).some((o) => elegidas.has(o))
    }
  }
}

/** Filtros con algo puesto, solo de columnas que existen y del tipo que toca. */
export function filtrosActivos<F>(vista: EstadoVista, columnas: readonly ColumnaLogica<F>[]): { columna: ColumnaLogica<F>; filtro: FiltroColumna }[] {
  return columnas.flatMap((columna) => {
    const filtro = vista.filtros[columna.id]
    return filtro && filtroActivo(filtro) && filtro.tipo === tipoFiltro(columna.tipo) ? [{ columna, filtro }] : []
  })
}

/** Texto de una celda tal y como se ve y se busca. */
export function textoCelda<F>(columna: ColumnaLogica<F>, fila: F): string {
  return columna.texto ? columna.texto(fila) : comoTexto(columna.valor(fila))
}

/** Búsqueda de la tabla (TA24): todas las palabras deben salir en alguna de las columnas visibles o en el texto
 * extra que da la app (`masTexto`, por ejemplo los formatos y lotes de las líneas de un pedido; GRL-1054). */
export function cumpleBusqueda<F>(fila: F, columnasVisibles: readonly ColumnaLogica<F>[], busqueda: string, masTexto?: (fila: F) => string): boolean {
  const palabras = normalizarTexto(busqueda).split(/\s+/).filter(Boolean)
  if (palabras.length === 0) return true
  const todo = normalizarTexto([...columnasVisibles.map((c) => textoCelda(c, fila)), masTexto?.(fila) ?? ""].join(" \u0000 "))
  return palabras.every((p) => todo.includes(p))
}

/** Filtros (todos a la vez), búsqueda y orden. */
export function aplicarVista<F>(filas: readonly F[], columnas: readonly ColumnaLogica<F>[], vista: EstadoVista, visibles: readonly ColumnaLogica<F>[] = columnas, masTexto?: (fila: F) => string): F[] {
  const activos = filtrosActivos(vista, columnas)
  const filtradas = filas.filter(
    (fila) =>
      activos.every(({ columna, filtro }) => cumpleFiltro(columna.valor(fila), filtro, columna.texto?.(fila))) &&
      cumpleBusqueda(fila, visibles, vista.busqueda, masTexto),
  )
  return ordenarFilas(filtradas, columnas, vista.orden)
}

/** Opciones de una lista: las declaradas o las de las filas (de la A a la Z), con «Sin dato» al final si hay vacías. */
export function opcionesDeColumna<F>(columna: ColumnaLogica<F>, filas: readonly F[]): string[] {
  const vistas = new Set<string>()
  for (const fila of filas) for (const o of opcionesDeValor(columna.valor(fila))) vistas.add(o)
  const base = columna.opciones ? [...columna.opciones] : [...vistas].filter((o) => o !== OPCION_VACIA).sort((a, b) => comparadorTexto.compare(a, b))
  return vistas.has(OPCION_VACIA) && !base.includes(OPCION_VACIA) ? [...base, OPCION_VACIA] : base
}

// ---- Agrupar (TA20) ----

export type Grupo<F> = { clave: string; filas: F[] }

export const esAgrupable = <F>(c: ColumnaLogica<F>) => c.agrupable ?? (c.tipo === "lista" || c.tipo === "texto")

/**
 * Agrupa las filas (ya filtradas y ordenadas) por el texto de una columna. Los grupos van en el orden de la lista
 * declarada; si no hay lista y las filas vienen ordenadas por esa columna (`ordenada`), en ese mismo orden (así las
 * fechas salen por fecha y no por su texto); si no, de la A a la Z. «Sin dato», siempre al final. Dentro de cada grupo
 * se conserva el orden. Los grupos vacíos no existen.
 */
export function agruparFilas<F>(filas: readonly F[], columna: ColumnaLogica<F>, ordenada = false): Grupo<F>[] {
  const mapa = new Map<string, F[]>()
  for (const fila of filas) {
    const v = columna.valor(fila)
    const clave = esVacio(v) ? OPCION_VACIA : textoCelda(columna, fila)
    const lista = mapa.get(clave)
    if (lista) lista.push(fila)
    else mapa.set(clave, [fila])
  }
  const claves = [...mapa.keys()]
  const posicion = (k: string) => (columna.opciones ? columna.opciones.indexOf(k) : -1)
  claves.sort((a, b) => {
    if (a === OPCION_VACIA || b === OPCION_VACIA) return a === b ? 0 : a === OPCION_VACIA ? 1 : -1
    const pa = posicion(a)
    const pb = posicion(b)
    if (pa !== -1 || pb !== -1) return (pa === -1 ? Infinity : pa) - (pb === -1 ? Infinity : pb)
    // El Map conserva el orden de llegada y sort es estable: con las filas ya ordenadas, basta con no reordenar.
    if (ordenada) return 0
    return comparadorTexto.compare(a, b)
  })
  return claves.map((clave) => ({ clave, filas: mapa.get(clave)! }))
}

// ---- Totales (TA27) ----

/** Totales de las columnas que lo piden, de las filas dadas. Una columna sin números da null. */
export function calcularTotales<F>(filas: readonly F[], columnas: readonly ColumnaLogica<F>[]): Record<string, number | null> {
  const res: Record<string, number | null> = {}
  for (const c of columnas) {
    if (!c.total) continue
    if (typeof c.total === "function") {
      res[c.id] = c.total(filas)
      continue
    }
    const numeros = filas.map((f) => c.valor(f)).filter((v): v is number => typeof v === "number" && Number.isFinite(v))
    if (numeros.length === 0) {
      res[c.id] = null
      continue
    }
    const suma = numeros.reduce((a, b) => a + b, 0)
    res[c.id] = c.total === "suma" ? redondear(suma) : redondear(suma / numeros.length)
  }
  return res
}

const redondear = (n: number) => Math.round(n * 1e6) / 1e6

/** GRL-1053: un número por debajo de cero en una columna de número o de importe (para pintarlo en rojo, CO5). */
export function esNegativo(tipo: TipoColumna, v: ValorCelda): boolean {
  return (tipo === "numero" || tipo === "importe") && typeof v === "number" && Number.isFinite(v) && v < 0
}

// ---- Columnas: anchos, visibles, fijas y orden (TA13, TA15, TA25, TA26) ----

export const limitarAncho = (px: number): number => Math.min(ANCHO_MAX, Math.max(ANCHO_MIN, Math.round(px)))

/** Ids en el orden de la persona: los guardados que existen, y después los nuevos, en su orden de fábrica. */
export function idsEnOrden(idsFabrica: readonly string[], orden: readonly string[]): string[] {
  const existen = new Set(idsFabrica)
  const guardados = orden.filter((id, i) => existen.has(id) && orden.indexOf(id) === i)
  const vistos = new Set(guardados)
  return [...guardados, ...idsFabrica.filter((id) => !vistos.has(id))]
}

/** Las fijas en vigor: la primera de fábrica siempre, más las elegidas que existen, hasta tres. */
export function fijasEnVigor(idsFabrica: readonly string[], fijas: readonly string[]): string[] {
  if (idsFabrica.length === 0) return []
  const primera = idsFabrica[0]
  const resto = fijas.filter((id, i) => id !== primera && idsFabrica.includes(id) && fijas.indexOf(id) === i)
  return [primera, ...resto].slice(0, MAX_FIJAS)
}

/**
 * Cuántas columnas fijas se quedan pegadas a la izquierda (GRL-1000). La primera, siempre; las demás, mientras dejen
 * sitio para el resto. Las que no caben pegadas no se quitan: van a continuación y se llega a ellas desplazando la
 * tabla de lado. Con el ancho de la caja aún sin medir (0), todas.
 */
export function cuantasPegadas(anchosFijas: readonly number[], anchoCaja: number): number {
  if (anchoCaja <= 0) return anchosFijas.length
  const libre = Math.max(HUECO_LIBRE, anchoCaja * PARTE_LIBRE)
  let usado = 0
  for (let i = 0; i < anchosFijas.length; i++) {
    usado += anchosFijas[i]
    if (i > 0 && usado + libre > anchoCaja) return i
  }
  return anchosFijas.length
}

/**
 * Columnas que se pintan y en qué orden: primero las fijas (en el orden de la persona), después el resto. Una fija
 * no se puede ocultar. `quitadas` son las que salen por falta de ancho en el móvil (TA21).
 */
export function columnasAPintar<C extends { id: string }>(columnas: readonly C[], estado: EstadoColumnas, quitadas: ReadonlySet<string> = new Set()): { columna: C; fija: boolean }[] {
  const ids = columnas.map((c) => c.id)
  const enOrden = idsEnOrden(ids, estado.orden)
  const fijas = new Set(fijasEnVigor(ids, estado.fijas))
  const ocultas = new Set(estado.ocultas)
  const porId = new Map(columnas.map((c) => [c.id, c]))
  const visibles = enOrden.filter((id) => fijas.has(id) || (!ocultas.has(id) && !quitadas.has(id)))
  return [...visibles.filter((id) => fijas.has(id)), ...visibles.filter((id) => !fijas.has(id))].map((id) => ({ columna: porId.get(id)!, fija: fijas.has(id) }))
}

/** Sube o baja una columna un puesto entre las de su clase (las fijas solo entre fijas). Devuelve el orden nuevo. */
export function moverColumna(idsFabrica: readonly string[], estado: EstadoColumnas, id: string, paso: -1 | 1): string[] {
  const enOrden = idsEnOrden(idsFabrica, estado.orden)
  const fijas = new Set(fijasEnVigor(idsFabrica, estado.fijas))
  const esFija = fijas.has(id)
  const mismos = enOrden.filter((x) => fijas.has(x) === esFija)
  const i = mismos.indexOf(id)
  const j = i + paso
  if (i === -1 || j < 0 || j >= mismos.length) return enOrden
  const a = enOrden.indexOf(mismos[i])
  const b = enOrden.indexOf(mismos[j])
  const res = [...enOrden]
  ;[res[a], res[b]] = [res[b], res[a]]
  return res
}

/** Lleva una columna delante o detrás de otra (arrastre de la cabecera). Fijas y no fijas no se mezclan. */
export function llevarColumna(idsFabrica: readonly string[], estado: EstadoColumnas, id: string, destino: string, lado: "antes" | "despues"): string[] {
  const enOrden = idsEnOrden(idsFabrica, estado.orden)
  const fijas = new Set(fijasEnVigor(idsFabrica, estado.fijas))
  if (id === destino || fijas.has(id) !== fijas.has(destino)) return enOrden
  const sin = enOrden.filter((x) => x !== id)
  const k = sin.indexOf(destino)
  if (k === -1) return enOrden
  sin.splice(lado === "antes" ? k : k + 1, 0, id)
  return sin
}

/** Fija o suelta una columna (la primera no se suelta; como mucho, tres fijas). */
export function alternarFija(idsFabrica: readonly string[], estado: EstadoColumnas, id: string): string[] {
  const actuales = fijasEnVigor(idsFabrica, estado.fijas)
  if (id === idsFabrica[0]) return estado.fijas
  if (actuales.includes(id)) return estado.fijas.filter((x) => x !== id)
  return actuales.length >= MAX_FIJAS ? estado.fijas : [...estado.fijas.filter((x) => x !== id), id]
}

/** Vista de fábrica de una tabla: la vacía, con lo que la app quiera de partida (por ejemplo, agrupada por estado). */
export function vistaDeFabrica(parcial?: Partial<EstadoVista>): EstadoVista {
  return { ...VISTA_VACIA, ...parcial }
}

const huellaVista = (v: EstadoVista) =>
  JSON.stringify([
    v.orden,
    Object.entries(v.filtros)
      .filter(([, f]) => filtroActivo(f))
      .sort(([a], [b]) => a.localeCompare(b)),
    v.busqueda.trim(),
    v.grupo,
    [...v.plegados].sort(),
  ])

/** ¿La vista es distinta de la de fábrica? */
export function hayCambiosVista(v: EstadoVista, fabrica: EstadoVista = VISTA_VACIA): boolean {
  return huellaVista(v) !== huellaVista(fabrica)
}

export function hayCambiosColumnas(c: EstadoColumnas, idsFabrica: readonly string[], ocultasFabrica: readonly string[] = [], fijasFabrica: readonly string[] = []): boolean {
  const ordenDistinto = idsEnOrden(idsFabrica, c.orden).some((id, i) => id !== idsFabrica[i])
  const ocultas = [...c.ocultas].sort().join("|") !== [...ocultasFabrica].sort().join("|")
  const comoTextoFijas = (f: readonly string[]) => fijasEnVigor(idsFabrica, f).sort().join("|")
  const fijas = comoTextoFijas(c.fijas) !== comoTextoFijas(fijasFabrica)
  return Object.keys(c.anchos).length > 0 || ocultas || fijas || ordenDistinto
}

// ---- Textos de los chips (TA23) ----

const fechaCorta = (iso: string) => {
  const [a, m, d] = iso.split("-")
  return `${d}/${m}/${a}`
}
const numeroEs = (n: number) => new Intl.NumberFormat("es-ES", { maximumFractionDigits: 4, useGrouping: true }).format(n).replace("-", "−")

/** Resumen de un filtro para su chip: «contiene «ana»», «desde el 01/11/2026», «entre 1.000 y 5.000», «Abierta, Cerrada». */
export function textoFiltro(f: FiltroColumna): string {
  switch (f.tipo) {
    case "texto":
      return `contiene «${f.texto.trim()}»`
    case "fecha":
      if (f.desde && f.hasta) return `del ${fechaCorta(f.desde)} al ${fechaCorta(f.hasta)}`
      return f.desde ? `desde el ${fechaCorta(f.desde)}` : `hasta el ${fechaCorta(f.hasta!)}`
    case "numero":
      if (f.min !== null && f.max !== null) return `entre ${numeroEs(f.min)} y ${numeroEs(f.max)}`
      return f.min !== null ? `desde ${numeroEs(f.min)}` : `hasta ${numeroEs(f.max!)}`
    case "lista":
      return f.valores.join(", ")
  }
}

/** Filtro vacío del tipo que toca a la columna. */
export function filtroVacio(tipo: TipoColumna): FiltroColumna {
  switch (tipoFiltro(tipo)) {
    case "texto":
      return { tipo: "texto", texto: "" }
    case "fecha":
      return { tipo: "fecha", desde: null, hasta: null }
    case "numero":
      return { tipo: "numero", min: null, max: null }
    default:
      return { tipo: "lista", valores: [] }
  }
}
