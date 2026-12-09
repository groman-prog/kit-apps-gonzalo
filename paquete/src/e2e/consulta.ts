/**
 * Consulta de mentira (GRL-929): responde como la base de datos (PostgREST) a lo más común que piden las apps,
 * sobre filas inventadas. Sirve solo para las pruebas: nunca llega a la app publicada.
 *
 * Entiende: col=eq.v, neq, gt, gte, lt, lte, like, ilike (con *), in.(a,b), is.null|true|false, not.<op>,
 * or=(a.eq.1,b.is.null), order=col.asc|desc[.nullsfirst|.nullslast] (varias, con coma), limit y offset.
 * No entiende las tablas relacionadas de select: devuelve las filas tal cual se inventaron (ponles ya lo
 * relacionado si la pantalla lo necesita).
 */
export type Fila = Record<string, unknown>

const RESERVADOS = new Set(["select", "order", "limit", "offset", "or", "and", "on_conflict", "columns"])

function comoTexto(v: unknown): string {
  if (v === null || v === undefined) return ""
  return typeof v === "object" ? JSON.stringify(v) : String(v)
}

function comparar(a: unknown, b: string): number {
  const na = Number(a)
  const nb = Number(b)
  if (typeof a === "number" || (a !== "" && a !== null && !Number.isNaN(na) && !Number.isNaN(nb) && b.trim() !== "")) {
    return na - nb
  }
  const ta = comoTexto(a)
  return ta < b ? -1 : ta > b ? 1 : 0
}

function patron(p: string, sinMayusculas: boolean): RegExp {
  const cuerpo = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[*%]/g, ".*")
  return new RegExp(`^${cuerpo}$`, sinMayusculas ? "i" : "")
}

function lista(texto: string): string[] {
  const dentro = texto.replace(/^\(/, "").replace(/\)$/, "")
  return dentro === "" ? [] : dentro.split(",").map((s) => s.trim().replace(/^"(.*)"$/, "$1"))
}

/** Si el valor de la fila cumple el filtro («eq.5», «not.is.null», «in.(a,b)»…). */
export function cumple(valor: unknown, filtro: string): boolean {
  if (filtro.startsWith("not.")) return !cumple(valor, filtro.slice(4))
  const punto = filtro.indexOf(".")
  const op = punto === -1 ? filtro : filtro.slice(0, punto)
  const v = punto === -1 ? "" : filtro.slice(punto + 1)
  switch (op) {
    case "eq":
      return comoTexto(valor) === v
    case "neq":
      return comoTexto(valor) !== v
    case "gt":
      return valor !== null && valor !== undefined && comparar(valor, v) > 0
    case "gte":
      return valor !== null && valor !== undefined && comparar(valor, v) >= 0
    case "lt":
      return valor !== null && valor !== undefined && comparar(valor, v) < 0
    case "lte":
      return valor !== null && valor !== undefined && comparar(valor, v) <= 0
    case "like":
      return patron(v, false).test(comoTexto(valor))
    case "ilike":
      return patron(v, true).test(comoTexto(valor))
    case "in":
      return lista(v).includes(comoTexto(valor))
    case "is":
      if (v === "null") return valor === null || valor === undefined
      if (v === "true") return valor === true
      if (v === "false") return valor === false
      return false
    default:
      // Operador que no entiende: no filtra, para que la pantalla tenga datos.
      return true
  }
}

/** Parte «a.eq.1,b.is.null,and(c.gt.2,d.lt.3)» por las comas de primer nivel. */
function partes(texto: string): string[] {
  const res: string[] = []
  let nivel = 0
  let actual = ""
  for (const ch of texto) {
    if (ch === "(") nivel++
    if (ch === ")") nivel--
    if (ch === "," && nivel === 0) {
      res.push(actual)
      actual = ""
    } else actual += ch
  }
  if (actual) res.push(actual)
  return res
}

function cumpleCondicion(fila: Fila, condicion: string): boolean {
  const m = /^(or|and)\((.*)\)$/.exec(condicion)
  if (m) return cumpleGrupo(fila, m[1] as "or" | "and", m[2])
  const punto = condicion.indexOf(".")
  return cumple(fila[condicion.slice(0, punto)], condicion.slice(punto + 1))
}

function cumpleGrupo(fila: Fila, tipo: "or" | "and", dentro: string): boolean {
  const conds = partes(dentro)
  return tipo === "or" ? conds.some((c) => cumpleCondicion(fila, c)) : conds.every((c) => cumpleCondicion(fila, c))
}

function ordenar(filas: Fila[], orden: string): Fila[] {
  const claves = orden.split(",").map((parte) => {
    const [col, ...mods] = parte.split(".")
    return { col, desc: mods.includes("desc"), nulosPrimero: mods.includes("nullsfirst") || (mods.includes("desc") && !mods.includes("nullslast")) }
  })
  return [...filas].sort((a, b) => {
    for (const { col, desc, nulosPrimero } of claves) {
      const va = a[col]
      const vb = b[col]
      const na = va === null || va === undefined
      const nb = vb === null || vb === undefined
      if (na || nb) {
        if (na && nb) continue
        return na === nulosPrimero ? -1 : 1
      }
      const c = comparar(va, comoTexto(vb))
      if (c !== 0) return desc ? -c : c
    }
    return 0
  })
}

/** Aplica a las filas la consulta de la dirección. Devuelve las filas de la página y el total antes de limit. */
export function consultar(filas: Fila[], parametros: URLSearchParams): { filas: Fila[]; total: number } {
  let res = filas.filter((fila) => {
    for (const [clave, valor] of parametros) {
      if (clave === "or" || clave === "and") {
        if (!cumpleGrupo(fila, clave, valor.replace(/^\(/, "").replace(/\)$/, ""))) return false
      } else if (!RESERVADOS.has(clave) && !clave.includes(".") && !cumple(fila[clave], valor)) return false
    }
    return true
  })
  const orden = parametros.get("order")
  if (orden) res = ordenar(res, orden)
  const total = res.length
  const desde = Number(parametros.get("offset") ?? 0) || 0
  const limite = parametros.get("limit")
  res = res.slice(desde, limite === null ? undefined : desde + (Number(limite) || 0))
  return { filas: res, total }
}
