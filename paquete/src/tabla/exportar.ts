// Lo que baja «Exportar» (GRL-988, TA28): la vista actual, igual que se ve. Solo las columnas visibles, en su orden,
// con los filtros, la búsqueda y el orden aplicados. Si la tabla está agrupada, las filas salen grupo a grupo, en el
// orden de la pantalla, y la columna del grupo va delante aunque esté oculta (en pantalla se lee en la cabecera del
// grupo). Lógica pura: la usan el CSV y el Excel.

import { textoCelda, type ColumnaLogica, type Grupo, type TipoColumna, type ValorCelda } from "./logica.js"

export type ColumnaExportable<F> = ColumnaLogica<F> & {
  /** Valor para el archivo, si no es el de la celda. */
  exportar?: (fila: F) => string | number | null
}

export type TipoHoja = "texto" | "numero" | "importe" | "fecha"
export type HojaVista<F> = {
  columnas: { columna: ColumnaExportable<F>; titulo: string; tipo: TipoHoja }[]
  filas: (string | number | null)[][]
}

const tipoHoja = (t: TipoColumna): TipoHoja => (t === "lista" ? "texto" : t)

/** Valor de una celda para el archivo: cifras como números, fechas en ISO y el resto, el texto de la celda. */
export function valorExportado<F>(c: ColumnaExportable<F>, fila: F): string | number | null {
  if (c.exportar) return c.exportar(fila)
  const v: ValorCelda = c.valor(fila)
  if (c.tipo === "numero" || c.tipo === "importe") return typeof v === "number" ? v : null
  if (c.tipo === "fecha") return typeof v === "string" ? v.slice(0, 10) : null
  return textoCelda(c, fila) || null
}

/**
 * Filas de la vista, en el mismo orden que «Exportar»: las ya filtradas, buscadas y ordenadas. Con grupos, grupo a
 * grupo. Sin filas hijas. La usan la hoja y el aviso `alCambiarFilasFiltradas`.
 */
export function filasDeLaVista<F>(filas: readonly F[], grupos?: readonly Grupo<F>[] | null): F[] {
  return grupos ? grupos.flatMap((g) => g.filas) : [...filas]
}

/**
 * La hoja de la vista. `filas` son las ya filtradas, buscadas y ordenadas; `visibles`, las columnas que se ven, en su
 * orden. Con `grupo`, las filas van en el orden de sus grupos y la columna del grupo, delante si no se ve.
 */
export function hojaDeLaVista<F>(
  filas: readonly F[],
  visibles: readonly ColumnaExportable<F>[],
  grupo?: { columna: ColumnaExportable<F>; grupos: readonly Grupo<F>[] } | null,
): HojaVista<F> {
  const cols = visibles.filter((c) => !c.sinExportar)
  const conGrupo = grupo && !grupo.columna.sinExportar && !cols.some((c) => c.id === grupo.columna.id) ? [grupo.columna, ...cols] : cols
  const enOrden = filasDeLaVista(filas, grupo?.grupos)
  return {
    columnas: conGrupo.map((c) => ({ columna: c, titulo: c.titulo, tipo: tipoHoja(c.tipo) })),
    filas: enOrden.map((f) => conGrupo.map((c) => valorExportado(c, f))),
  }
}
