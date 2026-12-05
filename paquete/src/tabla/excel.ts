// Exportar a Excel (TA28, GRL-837). Escribe un .xlsx de verdad sin librerías: un zip sin comprimir con las partes
// mínimas de una hoja de cálculo. Las cifras van como números, los importes con formato de euros y las fechas como
// fechas de Excel, para que se puedan sumar, ordenar y filtrar en Excel.

export type TipoExcel = "texto" | "numero" | "importe" | "fecha"
export type CeldaExcel = string | number | null | undefined
export type HojaExcel = {
  nombre: string
  columnas: { titulo: string; tipo: TipoExcel; ancho?: number }[]
  filas: CeldaExcel[][]
}

const codificador = new TextEncoder()

// ---- Zip sin compresión (método 0) ----

const TABLA_CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(datos: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < datos.length; i++) c = TABLA_CRC[(c ^ datos[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** Junta archivos en un zip sin comprimir. */
export function crearZip(archivos: { nombre: string; datos: Uint8Array }[]): Uint8Array {
  const partes: Uint8Array[] = []
  const central: Uint8Array[] = []
  let desplazamiento = 0
  for (const a of archivos) {
    const nombre = codificador.encode(a.nombre)
    const crc = crc32(a.datos)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x0800, true) // nombres en UTF-8
    local.setUint16(8, 0, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, a.datos.length, true)
    local.setUint32(22, a.datos.length, true)
    local.setUint16(26, nombre.length, true)
    partes.push(new Uint8Array(local.buffer), nombre, a.datos)

    const cen = new DataView(new ArrayBuffer(46))
    cen.setUint32(0, 0x02014b50, true)
    cen.setUint16(4, 20, true)
    cen.setUint16(6, 20, true)
    cen.setUint16(8, 0x0800, true)
    cen.setUint32(16, crc, true)
    cen.setUint32(20, a.datos.length, true)
    cen.setUint32(24, a.datos.length, true)
    cen.setUint16(28, nombre.length, true)
    cen.setUint32(42, desplazamiento, true)
    central.push(new Uint8Array(cen.buffer), nombre)
    desplazamiento += 30 + nombre.length + a.datos.length
  }
  const tamCentral = central.reduce((s, p) => s + p.length, 0)
  const fin = new DataView(new ArrayBuffer(22))
  fin.setUint32(0, 0x06054b50, true)
  fin.setUint16(8, archivos.length, true)
  fin.setUint16(10, archivos.length, true)
  fin.setUint32(12, tamCentral, true)
  fin.setUint32(16, desplazamiento, true)
  const todo = [...partes, ...central, new Uint8Array(fin.buffer)]
  const res = new Uint8Array(todo.reduce((s, p) => s + p.length, 0))
  let i = 0
  for (const p of todo) {
    res.set(p, i)
    i += p.length
  }
  return res
}

// ---- Hoja de cálculo ----

// Quita los caracteres de control que Excel no admite (menos tabulador, salto de línea y retorno).
const sinControl = (t: string) =>
  Array.from(t)
    .filter((c) => {
      const n = c.charCodeAt(0)
      return n >= 32 || n === 9 || n === 10 || n === 13
    })
    .join("")

const escapar = (t: string) =>
  sinControl(t)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")

/** Letra de la columna de Excel: 0 → A, 25 → Z, 26 → AA. */
export function letraColumna(i: number): string {
  let s = ""
  let n = i + 1
  while (n > 0) {
    const r = (n - 1) % 26
    s = String.fromCharCode(65 + r) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

/** Número de serie de Excel de una fecha ISO (`aaaa-mm-dd`), o null si no es una fecha. */
export function serieExcel(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return null
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (Number.isNaN(ms)) return null
  return Math.round((ms - Date.UTC(1899, 11, 30)) / 86_400_000)
}

// Estilos: 0 normal, 1 cabecera en negrita, 2 importe en euros, 3 fecha, 4 número con miles.
const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="3" applyNumberFormat="1"/></cellXfs></styleSheet>`

function celda(ref: string, v: CeldaExcel, tipo: TipoExcel): string {
  if (v === null || v === undefined || v === "") return ""
  if (tipo === "fecha" && typeof v === "string") {
    const s = serieExcel(v)
    if (s !== null) return `<c r="${ref}" s="3"><v>${s}</v></c>`
  }
  if (typeof v === "number" && Number.isFinite(v)) {
    const estilo = tipo === "importe" ? ' s="2"' : tipo === "numero" && Number.isInteger(v) ? ' s="4"' : ""
    return `<c r="${ref}"${estilo}><v>${v}</v></c>`
  }
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapar(String(v))}</t></is></c>`
}

function hojaXml(h: HojaExcel): string {
  const cols = h.columnas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(8, Math.min(60, c.ancho ?? Math.max(10, c.titulo.length + 2)))}" customWidth="1"/>`).join("")
  const cabecera = `<row r="1">${h.columnas.map((c, i) => `<c r="${letraColumna(i)}1" s="1" t="inlineStr"><is><t xml:space="preserve">${escapar(c.titulo)}</t></is></c>`).join("")}</row>`
  const filas = h.filas.map((fila, f) => `<row r="${f + 2}">${h.columnas.map((c, i) => celda(`${letraColumna(i)}${f + 2}`, fila[i], c.tipo)).join("")}</row>`).join("")
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${cabecera}${filas}</sheetData></worksheet>`
}

/** Nombre de hoja válido para Excel: sin `[]:*?/\` y de 31 caracteres como mucho. */
export function nombreHoja(t: string): string {
  const limpio = t.replace(/[[\]:*?/\\]/g, " ").trim().slice(0, 31)
  return limpio || "Hoja1"
}

/** El .xlsx con una hoja. */
export function crearXlsx(hoja: HojaExcel): Uint8Array {
  const nombre = escapar(nombreHoja(hoja.nombre))
  const archivos = [
    {
      nombre: "[Content_Types].xml",
      texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    },
    {
      nombre: "_rels/.rels",
      texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      nombre: "xl/workbook.xml",
      texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${nombre}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    },
    {
      nombre: "xl/_rels/workbook.xml.rels",
      texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    { nombre: "xl/styles.xml", texto: ESTILOS },
    { nombre: "xl/worksheets/sheet1.xml", texto: hojaXml(hoja) },
  ]
  return crearZip(archivos.map((a) => ({ nombre: a.nombre, datos: codificador.encode(a.texto) })))
}

/** Nombre del archivo: «<nombre> aaaa-mm-dd.xlsx», sin caracteres que den problemas. */
export function nombreArchivo(nombre: string, hoy: Date = new Date()): string {
  const dia = hoy.toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" })
  return `${nombre.replace(/[\\/:*?"<>|]/g, " ").trim() || "tabla"} ${dia}.xlsx`
}

/** Descarga el .xlsx en el navegador. */
export function descargarXlsx(hoja: HojaExcel, archivo: string): void {
  const datos = crearXlsx(hoja)
  const blob = new Blob([datos.buffer as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = archivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
