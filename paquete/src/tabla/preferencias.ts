// Lo que la persona cambia en una tabla se guarda por usuario (TA31, GRL-837). La app da el almacén (por ejemplo,
// la tabla `preferencia_usuario` de su base); el kit solo valida lo que lee y decide cuándo guarda. Sin almacén,
// se recuerda en el navegador.
import {
  COLUMNAS_VACIAS,
  MAX_ORDEN,
  VISTA_VACIA,
  filtroActivo,
  limitarAncho,
  type EstadoColumnas,
  type EstadoVista,
  type FiltroColumna,
  type ReglaOrden,
} from "./logica.js"

export type PreferenciaTabla = { vista: EstadoVista; columnas: EstadoColumnas }
export const PREFERENCIA_VACIA: PreferenciaTabla = { vista: VISTA_VACIA, columnas: COLUMNAS_VACIAS }

/** Almacén de preferencias por usuario. `leer` devuelve null si no hay nada; lanza si falla. */
export interface AlmacenPreferencias {
  /** Id del usuario con sesión, o null. Se usa para la copia local, que pinta al instante. */
  usuario(): Promise<string | null>
  leer(clave: string): Promise<unknown>
  guardar(clave: string, valor: unknown): Promise<void>
  borrar?(clave: string): Promise<void>
}

/** Clave por tabla y versionada: `tabla.<id>.v2` (la v1 es la de Compras de Core Arrebola). */
export const clavePreferencia = (idTabla: string) => `tabla.${idTabla}.v2`
export const claveLocal = (clave: string, usuario: string | null) => `${clave}:${usuario ?? "sin-sesion"}`
export const MAX_PLEGADOS = 200

type Suelto = Record<string, unknown>
const esObjeto = (x: unknown): x is Suelto => typeof x === "object" && x !== null && !Array.isArray(x)
const esTextoONulo = (x: unknown) => x === null || typeof x === "string"
const esNumeroONulo = (x: unknown) => x === null || (typeof x === "number" && Number.isFinite(x))
const textos = (x: unknown, ids?: ReadonlySet<string>): string[] =>
  Array.isArray(x) ? [...new Set(x.filter((v): v is string => typeof v === "string" && (!ids || ids.has(v))))] : []

function filtroValido(x: unknown): x is FiltroColumna {
  if (!esObjeto(x)) return false
  switch (x.tipo) {
    case "texto":
      return typeof x.texto === "string"
    case "fecha":
      return esTextoONulo(x.desde) && esTextoONulo(x.hasta)
    case "numero":
      return esNumeroONulo(x.min) && esNumeroONulo(x.max)
    case "lista":
      return Array.isArray(x.valores) && x.valores.every((v) => typeof v === "string")
    default:
      return false
  }
}

/**
 * Lee una preferencia guardada (base o copia local). Lo que no vale o ya no existe se descarta: nunca rompe la
 * pantalla. `ids` son las columnas de la tabla hoy.
 */
export function leerPreferencia(x: unknown, ids: readonly string[]): PreferenciaTabla {
  if (!esObjeto(x)) return PREFERENCIA_VACIA
  const conocidas = new Set(ids)
  const v = esObjeto(x.vista) ? x.vista : {}
  const c = esObjeto(x.columnas) ? x.columnas : {}

  const orden: ReglaOrden[] = []
  if (Array.isArray(v.orden))
    for (const r of v.orden)
      if (esObjeto(r) && typeof r.id === "string" && conocidas.has(r.id) && (r.dir === "asc" || r.dir === "desc") && !orden.some((o) => o.id === r.id))
        orden.push({ id: r.id, dir: r.dir })

  const filtros: Record<string, FiltroColumna> = {}
  if (esObjeto(v.filtros)) for (const [id, f] of Object.entries(v.filtros)) if (conocidas.has(id) && filtroValido(f) && filtroActivo(f)) filtros[id] = f

  const anchos: Record<string, number> = {}
  if (esObjeto(c.anchos)) for (const [id, px] of Object.entries(c.anchos)) if (conocidas.has(id) && typeof px === "number" && Number.isFinite(px)) anchos[id] = limitarAncho(px)

  return {
    vista: {
      orden: orden.slice(0, MAX_ORDEN),
      filtros,
      busqueda: typeof v.busqueda === "string" ? v.busqueda.slice(0, 200) : "",
      grupo: typeof v.grupo === "string" && conocidas.has(v.grupo) ? v.grupo : null,
      plegados: textos(v.plegados).slice(0, MAX_PLEGADOS),
    },
    columnas: { anchos, ocultas: textos(c.ocultas, conocidas), fijas: textos(c.fijas, conocidas), orden: textos(c.orden, conocidas) },
  }
}

/** Lo que se guarda: solo filtros con algo puesto. */
export function preferenciaParaGuardar(p: PreferenciaTabla): PreferenciaTabla {
  return { ...p, vista: { ...p.vista, filtros: Object.fromEntries(Object.entries(p.vista.filtros).filter(([, f]) => filtroActivo(f))) } }
}

/** Almacén que solo usa el navegador (sin sesión o sin base). */
export const almacenNavegador: AlmacenPreferencias = {
  usuario: async () => null,
  leer: async (clave) => leerLocal(claveLocal(clave, null)),
  guardar: async (clave, valor) => escribirLocal(claveLocal(clave, null), valor),
  borrar: async (clave) => escribirLocal(claveLocal(clave, null), null),
}

export function leerLocal(clave: string): unknown {
  try {
    const t = globalThis.localStorage?.getItem(clave)
    return t ? JSON.parse(t) : null
  } catch {
    return null
  }
}

export function escribirLocal(clave: string, valor: unknown): void {
  try {
    if (valor === null) globalThis.localStorage?.removeItem(clave)
    else globalThis.localStorage?.setItem(clave, JSON.stringify(valor))
  } catch {
    // Sin almacenamiento local no pasa nada: la fuente es el almacén de la app.
  }
}
