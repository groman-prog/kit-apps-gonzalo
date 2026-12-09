// «base comprobar» (GRL-827): comprueba que una app sigue la Base común.
// Lo ejecuta el archivo «Base común» de cada app en cada PR, en cada cambio que llega a main
// (también los que hace Lovable directamente) y una vez al día:
//   bun .kit-base/scripts/base-comprobar.ts <carpeta de la app>
// Sale con 1 si algo no cumple y no tiene una excepción vigente.
//
// Reglas de esta primera pasada:
// - bloque-base: el bloque BASE de AGENTS.md es el vigente del kit (base/bloque-base.md), letra a letra.
//   Al cambiar de versión, la anterior (base/bloque-base-anterior.md) se admite, letra a letra, hasta
//   BASE_ANTERIOR_HASTA, con un aviso: así una app que aún no se puede tocar no se pone en rojo.
// - sin-dialogos-del-navegador: nada de alert, confirm ni prompt en src (la Base pide AlertDialog o Dialog).
// - excepciones: base.excepciones.json bien escrito y sin excepciones caducadas.
// - sin-sesion-de-mentira (GRL-929): nada de src importa las ayudas de pruebas del kit (kit-apps-gonzalo/e2e),
//   para que la sesión de mentira nunca llegue a la app publicada.
// - comunes-al-dia (GRL-929): los archivos comunes (base/comunes.json) son los del kit. Atrasados: aviso.
//   Cambiados a mano en la app o que faltan: rojo. Ver scripts/base-comunes.ts.
// Las reglas de la tabla, el formulario, el formato y la IA llegarán con esas piezas del kit.
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { type Comun, comprobarComunes, manifiestoDelKit, REGLA_COMUNES } from "./base-comunes"

export type Hallazgo = { regla: string; archivo: string; linea: number; motivo: string }

export type Excepcion = {
  regla: string
  archivo: string
  motivo: string
  aprobada_por: string
  caduca: string
}

export const REGLAS = {
  "bloque-base": "El bloque BASE de AGENTS.md es el vigente, igual en las cuatro apps.",
  "sin-dialogos-del-navegador": "Sin alert, confirm ni prompt: AlertDialog o Dialog.",
  excepciones: "base.excepciones.json bien escrito y sin excepciones caducadas.",
  "sin-sesion-de-mentira": "La sesión de mentira del kit (kit-apps-gonzalo/e2e) solo se usa en e2e/, nunca en src/.",
  [REGLA_COMUNES]: "Los archivos comunes (guía, claves olvidadas, Dependabot…) son iguales a los del kit.",
} as const

/** Reglas que admiten excepción (la de las excepciones, no). */
const REGLAS_CON_EXCEPCION = new Set(["bloque-base", "sin-dialogos-del-navegador", REGLA_COMUNES])

export const ARCHIVO_EXCEPCIONES = "base.excepciones.json"

/** Último día (en Madrid) en que se admite la versión anterior del bloque BASE. */
export const BASE_ANTERIOR_HASTA = "2026-12-31"

/** La versión anterior del bloque, admitida hasta una fecha mientras las apps se ponen al día. */
export type BloqueAnterior = { texto: string; hasta: string; hoy: string }

const INICIO = /^<!-- BASE:BEGIN (v\d+)\b/
const FIN = /^<!-- BASE:END -->/

function bloque(texto: string): { lineas: string[]; desde: number; version: string | null }[] {
  const lineas = texto.split(/\r?\n/)
  const bloques: { lineas: string[]; desde: number; version: string | null }[] = []
  for (let i = 0; i < lineas.length; i++) {
    const m = INICIO.exec(lineas[i])
    if (!m) continue
    const fin = lineas.findIndex((l, j) => j > i && FIN.test(l))
    bloques.push({
      lineas: lineas.slice(i, fin === -1 ? lineas.length : fin + 1),
      desde: i + 1,
      version: fin === -1 ? null : m[1],
    })
  }
  return bloques
}

function mismasLineas(a: string[], b: string[]): number {
  const largo = Math.max(a.length, b.length)
  for (let i = 0; i < largo; i++) if (a[i] !== b[i]) return i
  return -1
}

/**
 * Si la app sigue en la versión anterior del bloque, igual letra a letra y aún dentro de plazo, el
 * aviso que hay que dar; si no, null.
 */
export function avisoDeBloqueAnterior(agentes: string | null, anterior?: BloqueAnterior): string | null {
  if (agentes === null || !anterior || anterior.hoy > anterior.hasta) return null
  const [previo] = bloque(anterior.texto)
  const bloques = bloque(agentes)
  if (!previo?.version || bloques.length !== 1 || bloques[0].version !== previo.version) return null
  if (mismasLineas(bloques[0].lineas, previo.lineas) !== -1) return null
  return `La Base de esta app es la ${previo.version}, la anterior. Se admite hasta el ${anterior.hasta}: ponla al día antes.`
}

/** Compara el bloque BASE de AGENTS.md con el vigente del kit (o con el anterior, mientras se admita). */
export function comprobarBloque(
  agentes: string | null,
  vigente: string,
  anterior?: BloqueAnterior,
): Hallazgo[] {
  if (avisoDeBloqueAnterior(agentes, anterior)) return []
  const fallo = (linea: number, motivo: string): Hallazgo[] => [
    { regla: "bloque-base", archivo: "AGENTS.md", linea, motivo },
  ]
  if (agentes === null) return fallo(0, "No hay AGENTS.md.")
  const [canon] = bloque(vigente)
  if (!canon?.version) throw new Error("El bloque vigente del kit no tiene la forma esperada.")
  const bloques = bloque(agentes)
  if (bloques.length === 0) return fallo(0, `No tiene el bloque BASE (vigente: ${canon.version}).`)
  if (bloques.length > 1) return fallo(bloques[1].desde, "Tiene más de un bloque BASE.")
  const [app] = bloques
  if (!app.version) return fallo(app.desde, "El bloque BASE no se cierra con <!-- BASE:END -->.")
  if (app.version !== canon.version) {
    return fallo(app.desde, `La Base de esta app es la ${app.version} y la vigente es la ${canon.version}.`)
  }
  const distinta = mismasLineas(app.lineas, canon.lineas)
  if (distinta !== -1) {
    return fallo(
      app.desde + distinta,
      "El bloque BASE no es igual al vigente. Se cambia en el kit y en las cuatro apps a la vez, nunca en una sola.",
    )
  }
  return []
}

// alert(…), confirm(…) o prompt(…) sueltos o con window. / globalThis. delante; no x.confirm(…) ni confirmar(…).
const RE_DIALOGO = /(?<![\w$.])(?:(?:window|globalThis)\.)?(alert|confirm|prompt)\s*\(/

function sinTextos(linea: string): string {
  return linea
    .replace(/"(?:[^"\\]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\]|\\.)*'/g, "''")
    .replace(/`(?:[^`\\]|\\.)*`/g, "``")
    .replace(/\/\/.*$/, "")
}

const RE_SESION_DE_MENTIRA = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)["']kit-apps-gonzalo\/e2e["']/

/** Importaciones de las ayudas de pruebas del kit en un archivo de src (GRL-929). */
export function sesionDeMentiraEnTexto(archivo: string, texto: string): Hallazgo[] {
  const hallazgos: Hallazgo[] = []
  texto.split(/\r?\n/).forEach((linea, i) => {
    if (RE_SESION_DE_MENTIRA.test(linea)) {
      hallazgos.push({
        regla: "sin-sesion-de-mentira",
        archivo,
        linea: i + 1,
        motivo: "Importa la sesión de mentira del kit. Solo vale en las pruebas (e2e/), nunca en la app.",
      })
    }
  })
  return hallazgos
}

/** alert, confirm y prompt del navegador en un archivo de código. */
export function dialogosEnTexto(archivo: string, texto: string): Hallazgo[] {
  const hallazgos: Hallazgo[] = []
  texto.split(/\r?\n/).forEach((linea, i) => {
    const limpia = linea.trimStart()
    if (limpia.startsWith("//") || limpia.startsWith("*") || limpia.startsWith("/*")) return
    const m = RE_DIALOGO.exec(sinTextos(linea))
    if (m) {
      hallazgos.push({
        regla: "sin-dialogos-del-navegador",
        archivo,
        linea: i + 1,
        motivo: `Usa ${m[1]}() del navegador. La Base pide AlertDialog o Dialog.`,
      })
    }
  })
  return hallazgos
}

export function esGenerado(texto: string): boolean {
  const cabecera = texto.split(/\r?\n/, 8).join("\n")
  return /automatically generated|generado automáticamente/i.test(cabecera)
}

const EXTENSIONES_CODIGO = /\.(?:ts|tsx|js|jsx|mjs|cjs)$/
const ES_PRUEBA = /(?:\.test\.|\.spec\.|(?:^|\/)(?:test|tests|__tests__)\/)/

/** Archivos de código de src, sin pruebas. Rutas relativas a la app, con «/». */
export function archivosDeCodigo(raiz: string): string[] {
  const src = join(raiz, "src")
  if (!existsSync(src)) return []
  const archivos: string[] = []
  const recorrer = (dir: string) => {
    for (const entrada of readdirSync(dir, { withFileTypes: true })) {
      if (entrada.name === "node_modules" || entrada.name.startsWith(".")) continue
      const ruta = join(dir, entrada.name)
      if (entrada.isDirectory()) recorrer(ruta)
      else if (EXTENSIONES_CODIGO.test(entrada.name)) {
        const rel = relative(raiz, ruta).replaceAll("\\", "/")
        if (!ES_PRUEBA.test(rel)) archivos.push(rel)
      }
    }
  }
  recorrer(src)
  return archivos.sort()
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/

function esFecha(texto: string): boolean {
  if (!FECHA.test(texto)) return false
  const d = new Date(`${texto}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto
}

/** Lee base.excepciones.json. Sin archivo, no hay excepciones. */
export function leerExcepciones(
  texto: string | null,
  hoy: string,
): { excepciones: Excepcion[]; hallazgos: Hallazgo[] } {
  const fallo = (motivo: string): Hallazgo => ({
    regla: "excepciones",
    archivo: ARCHIVO_EXCEPCIONES,
    linea: 0,
    motivo,
  })
  if (texto === null) return { excepciones: [], hallazgos: [] }
  let datos: unknown
  try {
    datos = JSON.parse(texto)
  } catch {
    return { excepciones: [], hallazgos: [fallo("No es un JSON válido.")] }
  }
  const lista = (datos as { excepciones?: unknown } | null)?.excepciones
  if (!Array.isArray(lista)) {
    return { excepciones: [], hallazgos: [fallo('Debe ser { "excepciones": [ … ] }.')] }
  }
  const excepciones: Excepcion[] = []
  const hallazgos: Hallazgo[] = []
  lista.forEach((e: Record<string, unknown> | null, i) => {
    const n = `La excepción ${i + 1}`
    const texto = (campo: string) => (typeof e?.[campo] === "string" ? (e[campo] as string).trim() : "")
    const faltan = ["regla", "archivo", "motivo", "aprobada_por", "caduca"].filter((c) => !texto(c))
    if (faltan.length > 0) {
      hallazgos.push(fallo(`${n} no tiene: ${faltan.join(", ")}.`))
      return
    }
    const ex: Excepcion = {
      regla: texto("regla"),
      archivo: texto("archivo"),
      motivo: texto("motivo"),
      aprobada_por: texto("aprobada_por"),
      caduca: texto("caduca"),
    }
    if (!REGLAS_CON_EXCEPCION.has(ex.regla)) {
      hallazgos.push(fallo(`${n} es de una regla que no existe o no admite excepción: ${ex.regla}.`))
      return
    }
    if (!esFecha(ex.caduca)) {
      hallazgos.push(fallo(`${n} tiene una fecha de caducidad que no es AAAA-MM-DD: ${ex.caduca}.`))
      return
    }
    if (ex.caduca < hoy) {
      hallazgos.push(
        fallo(`La excepción de ${ex.regla} en ${ex.archivo} caducó el ${ex.caduca}: arréglalo o pide a Gonzalo otra fecha.`),
      )
      return
    }
    excepciones.push(ex)
  })
  return { excepciones, hallazgos }
}

/** Aparta los hallazgos que tienen una excepción vigente para su regla y su archivo. */
export function aplicarExcepciones(
  hallazgos: Hallazgo[],
  excepciones: Excepcion[],
): { quedan: Hallazgo[]; apartados: Hallazgo[]; sinUso: Excepcion[] } {
  const cubre = (e: Excepcion, h: Hallazgo) => e.regla === h.regla && e.archivo === h.archivo
  return {
    quedan: hallazgos.filter((h) => !excepciones.some((e) => cubre(e, h))),
    apartados: hallazgos.filter((h) => excepciones.some((e) => cubre(e, h))),
    sinUso: excepciones.filter((e) => !hallazgos.some((h) => cubre(e, h))),
  }
}

function leer(ruta: string): string | null {
  return existsSync(ruta) ? readFileSync(ruta, "utf8") : null
}

export function comprobarApp(
  raiz: string,
  vigente: string,
  hoy: string,
  anterior?: { texto: string; hasta: string },
  comunes?: { kit: string; lista: Comun[] },
): { hallazgos: Hallazgo[]; apartados: Hallazgo[]; sinUso: Excepcion[]; avisos: string[] } {
  const agentes = leer(join(raiz, "AGENTS.md"))
  const previo = anterior ? { ...anterior, hoy } : undefined
  const aviso = avisoDeBloqueAnterior(agentes, previo)
  const encontrados = [...comprobarBloque(agentes, vigente, previo)]
  const deComunes = comunes ? comprobarComunes(raiz, comunes.kit, comunes.lista) : { hallazgos: [], avisos: [] }
  encontrados.push(...deComunes.hallazgos)
  for (const archivo of archivosDeCodigo(raiz)) {
    const texto = readFileSync(join(raiz, archivo), "utf8")
    encontrados.push(...sesionDeMentiraEnTexto(archivo, texto))
    if (!esGenerado(texto)) encontrados.push(...dialogosEnTexto(archivo, texto))
  }
  const leidas = leerExcepciones(leer(join(raiz, ARCHIVO_EXCEPCIONES)), hoy)
  const { quedan, apartados, sinUso } = aplicarExcepciones(encontrados, leidas.excepciones)
  return {
    hallazgos: [...leidas.hallazgos, ...quedan],
    apartados,
    sinUso,
    avisos: [...(aviso ? [`Aviso  AGENTS.md  [bloque-base] ${aviso}`] : []), ...deComunes.avisos],
  }
}

/** La fecha de hoy en Madrid, AAAA-MM-DD. */
export function hoyEnMadrid(ahora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(ahora)
}

function donde(h: Hallazgo): string {
  return h.linea > 0 ? `${h.archivo}:${h.linea}` : h.archivo
}

const esCli = Boolean((import.meta as ImportMeta & { main?: boolean }).main)
if (esCli) {
  const raiz = process.argv[2] ?? "."
  const vigente = readFileSync(new URL("../base/bloque-base.md", import.meta.url), "utf8")
  const rutaAnterior = new URL("../base/bloque-base-anterior.md", import.meta.url)
  const anterior = existsSync(rutaAnterior)
    ? { texto: readFileSync(rutaAnterior, "utf8"), hasta: BASE_ANTERIOR_HASTA }
    : undefined
  const kit = fileURLToPath(new URL("..", import.meta.url))
  const comunes = { kit, lista: manifiestoDelKit(kit) }
  const { hallazgos, apartados, sinUso, avisos } = comprobarApp(raiz, vigente, hoyEnMadrid(), anterior, comunes)
  for (const a of avisos) console.log(a)
  for (const h of apartados) console.log(`Con excepción  ${donde(h)}  [${h.regla}] ${h.motivo}`)
  for (const e of sinUso) {
    console.log(`Aviso  ${ARCHIVO_EXCEPCIONES}: la excepción de ${e.regla} en ${e.archivo} ya no hace falta. Puedes quitarla.`)
  }
  if (hallazgos.length === 0) {
    console.log("Base común: todo en orden.")
    process.exit(0)
  }
  for (const h of hallazgos) console.log(`${donde(h)}  [${h.regla}] ${h.motivo}`)
  console.log(
    `\n${hallazgos.length} cosa(s) no siguen la Base. Arréglalas o, si Gonzalo lo aprueba, apunta una excepción con fecha de caducidad en ${ARCHIVO_EXCEPCIONES}:\n` +
      '{ "excepciones": [ { "regla": "…", "archivo": "src/…", "motivo": "…", "aprobada_por": "Gonzalo, AAAA-MM-DD", "caduca": "AAAA-MM-DD" } ] }',
  )
  process.exit(1)
}
