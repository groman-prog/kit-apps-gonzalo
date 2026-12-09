// Formato común (GRL-837): fechas, números e importes escritos igual en las cuatro apps. Sin dependencias.
// En la base, fechas ISO; en pantalla, «05/12/2026» en tablas y «5 dic» en textos cortos.


const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"]
const numero = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2, useGrouping: true })
const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** El signo menos tipográfico («−») en vez del guion. */
const conMenos = (t: string) => t.replace(/^-/, "−")

/** Agrupa también los miles de cuatro cifras (1.234), que Intl deja sin punto en es-ES. */
function agruparMiles(t: string): string {
  return t.replace(/^(−?)(\d{1,3})(\d{3})(?=(,|\s|$))/, "$1$2.$3")
}

export function formatoNumero(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return ""
  return agruparMiles(conMenos(numero.format(n)))
}

export function formatoImporte(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return ""
  return agruparMiles(conMenos(euros.format(n)))
}

/** Lee un número escrito en español: «1.234,5», «1234,5», «12.5» o «−3». Devuelve null si no es un número. */
export function leerNumero(texto: string): number | null {
  let t = texto.trim().replace(/\s|€/g, "").replace(/^−/, "-")
  if (!t) return null
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".")
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "")
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

const diaMadrid = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" })

/** Día de un texto ISO. Si lleva hora, el día en Madrid. Null si no vale. */
function partes(iso: string | null | undefined): [number, number, number] | null {
  let texto = iso ?? ""
  if (texto.length > 10) {
    const d = new Date(texto)
    if (Number.isNaN(d.getTime())) return null
    texto = diaMadrid.format(d)
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto)
  if (!m) return null
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const f = new Date(Date.UTC(a, me - 1, d))
  return f.getUTCMonth() === me - 1 && f.getUTCDate() === d ? [a, me, d] : null
}

/** «05/12/2026»: para tablas y Excel. */
export function formatoFecha(iso: string | null | undefined): string {
  const p = partes(iso)
  return p ? `${String(p[2]).padStart(2, "0")}/${String(p[1]).padStart(2, "0")}/${p[0]}` : ""
}

/** «5 dic» (o «5 dic 2025» si no es de este año): para textos cortos. */
export function formatoFechaCorta(iso: string | null | undefined, hoy = new Date()): string {
  const p = partes(iso)
  if (!p) return ""
  const base = `${p[2]} ${MESES_CORTOS[p[1] - 1]}`
  return p[0] === hoy.getFullYear() ? base : `${base} ${p[0]}`
}

/** Lee «5/12/2026», «05-12-26» o «2026-12-05» y devuelve el día ISO, o null. */
export function leerFecha(texto: string): string | null {
  const t = texto.trim()
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t)
  const es = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t)
  let a: number, m: number, d: number
  if (iso) [a, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])]
  else if (es) [d, m, a] = [Number(es[1]), Number(es[2]), es[3].length === 2 ? 2000 + Number(es[3]) : Number(es[3])]
  else return null
  const salida = `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
  return partes(salida) ? salida : null
}

/** «Hoy, 09:40», «Ayer, 17:12», «21 oct» o «21 oct 2025», en la hora de quien mira: para cuándo pasó algo (GRL-931). */
export function formatoMomento(iso: string | null | undefined, ahora = new Date()): string {
  if (!iso) return ""
  const f = new Date(iso)
  if (Number.isNaN(f.getTime())) return ""
  const mismoDia = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  const hora = `${String(f.getHours()).padStart(2, "0")}:${String(f.getMinutes()).padStart(2, "0")}`
  const ayer = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 1)
  if (mismoDia(f, ahora)) return `Hoy, ${hora}`
  if (mismoDia(f, ayer)) return `Ayer, ${hora}`
  const base = `${f.getDate()} ${MESES_CORTOS[f.getMonth()]}`
  return f.getFullYear() === ahora.getFullYear() ? base : `${base} ${f.getFullYear()}`
}
