import { describe, expect, it } from "vitest"
import {
  COLUMNAS_VACIAS,
  VISTA_VACIA,
  agruparFilas,
  alternarFija,
  aplicarVista,
  calcularTotales,
  esNegativo,
  columnasAPintar,
  cuantasPegadas,
  cumpleBusqueda,
  hayCambiosColumnas,
  hayCambiosVista,
  vistaDeFabrica,
  idsEnOrden,
  llevarColumna,
  moverColumna,
  opcionesDeColumna,
  ordenAlPulsar,
  ordenarFilas,
  textoFiltro,
  type ColumnaLogica,
} from "./logica"

type Fila = { id: string; obra: string; horas: number | null; importe: number; fecha: string | null; estado: string }

const filas: Fila[] = [
  { id: "1", obra: "Nave Ejemplo", horas: 8, importe: 100.5, fecha: "2026-11-21", estado: "Entregada" },
  { id: "2", obra: "Bloque Ácido", horas: null, importe: 20, fecha: null, estado: "Sin entregar" },
  { id: "3", obra: "Nave Ejemplo", horas: 4, importe: 50, fecha: "2026-12-01", estado: "Validada" },
  { id: "4", obra: "Almacén Prueba", horas: 8, importe: 10, fecha: "2026-11-30", estado: "Entregada" },
]

const col: ColumnaLogica<Fila>[] = [
  { id: "obra", titulo: "Obra", tipo: "texto", valor: (f) => f.obra },
  { id: "horas", titulo: "Horas", tipo: "numero", valor: (f) => f.horas, total: "suma" },
  { id: "importe", titulo: "Importe", tipo: "importe", valor: (f) => f.importe, total: "media" },
  { id: "fecha", titulo: "Fecha", tipo: "fecha", valor: (f) => f.fecha },
  { id: "estado", titulo: "Estado", tipo: "lista", valor: (f) => f.estado, opciones: ["Sin entregar", "Entregada", "Validada"] },
]
const ids = col.map((c) => c.id)
const idsDe = (fs: Fila[]) => fs.map((f) => f.id).join(",")

describe("ordenar por varias columnas (TA22)", () => {
  it("la primera regla manda y la segunda desempata; vacíos al final", () => {
    expect(idsDe(ordenarFilas(filas, col, [{ id: "horas", dir: "desc" }, { id: "obra", dir: "asc" }]))).toBe("4,1,3,2")
    expect(idsDe(ordenarFilas(filas, col, [{ id: "horas", dir: "asc" }]))).toBe("3,1,4,2")
  })
  it("ignora columnas que no existen y conserva el orden de entrada", () => {
    expect(idsDe(ordenarFilas(filas, col, [{ id: "nada", dir: "asc" }]))).toBe("1,2,3,4")
  })
  it("pulsar la cabecera: asc, desc, sin orden; con Mayús añade hasta tres", () => {
    let o = ordenAlPulsar([], "obra", false)
    expect(o).toEqual([{ id: "obra", dir: "asc" }])
    o = ordenAlPulsar(o, "obra", false)
    expect(o).toEqual([{ id: "obra", dir: "desc" }])
    expect(ordenAlPulsar(o, "obra", false)).toEqual([])
    o = ordenAlPulsar(o, "horas", true)
    expect(o).toEqual([{ id: "obra", dir: "desc" }, { id: "horas", dir: "asc" }])
    o = ordenAlPulsar(ordenAlPulsar(o, "fecha", true), "estado", true)
    expect(o).toHaveLength(3)
    expect(ordenAlPulsar(o, "horas", true)[1]).toEqual({ id: "horas", dir: "desc" })
    expect(ordenAlPulsar(ordenAlPulsar(o, "horas", true), "horas", true).map((r) => r.id)).toEqual(["obra", "fecha"])
    expect(ordenAlPulsar(o, "obra", false)).toEqual([{ id: "obra", dir: "asc" }])
  })
})

describe("filtros y búsqueda (TA23, TA24)", () => {
  it("aplica todos los filtros a la vez", () => {
    const v = { ...VISTA_VACIA, filtros: { estado: { tipo: "lista" as const, valores: ["Entregada"] }, importe: { tipo: "numero" as const, min: 50, max: null } } }
    expect(idsDe(aplicarVista(filas, col, v))).toBe("1")
  })
  it("fecha por rango, sin vacíos", () => {
    const v = { ...VISTA_VACIA, filtros: { fecha: { tipo: "fecha" as const, desde: "2026-11-30", hasta: null } } }
    expect(idsDe(aplicarVista(filas, col, v))).toBe("3,4")
  })
  it("busca sin tildes ni mayúsculas, todas las palabras", () => {
    expect(cumpleBusqueda(filas[1], col, "acido")).toBe(true)
    expect(idsDe(aplicarVista(filas, col, { ...VISTA_VACIA, busqueda: "nave valid" }))).toBe("3")
  })
  it("busca también en el texto extra de la app (GRL-1054: las líneas de un pedido)", () => {
    expect(cumpleBusqueda(filas[1], col, "malla")).toBe(false)
    expect(cumpleBusqueda(filas[1], col, "malla", () => "Malla 2 kg")).toBe(true)
    expect(idsDe(aplicarVista(filas, col, { ...VISTA_VACIA, busqueda: "malla" }, col, (f) => (f === filas[1] ? "Malla 2 kg" : "")))).toBe(idsDe([filas[1]]))
  })
  it("opciones de lista: las declaradas en su orden", () => {
    expect(opcionesDeColumna(col[4], filas)).toEqual(["Sin entregar", "Entregada", "Validada"])
    expect(opcionesDeColumna(col[0], filas)).toEqual(["Almacén Prueba", "Bloque Ácido", "Nave Ejemplo"])
  })
  it("textos de los chips", () => {
    expect(textoFiltro({ tipo: "numero", min: 1000, max: 5000 })).toBe("entre 1.000 y 5.000")
    expect(textoFiltro({ tipo: "fecha", desde: "2026-11-01", hasta: null })).toBe("desde el 01/11/2026")
  })
})

describe("agrupar y totales (TA20, TA27)", () => {
  it("grupos en el orden de la lista, sin grupos vacíos", () => {
    const g = agruparFilas(filas, col[4])
    expect(g.map((x) => `${x.clave}:${x.filas.length}`)).toEqual(["Sin entregar:1", "Entregada:2", "Validada:1"])
  })
  it("grupos de texto de la A a la Z, con «Sin dato» al final", () => {
    const g = agruparFilas(filas, { id: "f", titulo: "F", tipo: "texto", valor: (f) => f.fecha })
    expect(g.at(-1)?.clave).toBe("Sin dato")
  })
  it("grupos en el orden de las filas si vienen ordenadas por esa columna (fechas por fecha, no por su texto)", () => {
    type D = { dia: string | null }
    // Ordenadas por día, de la más reciente a la más antigua.
    const dias: D[] = [{ dia: "2026-12-01" }, { dia: "2026-11-30" }, { dia: null }, { dia: "2026-11-30" }]
    const columna: ColumnaLogica<D> = {
      id: "dia",
      titulo: "Día",
      tipo: "fecha",
      valor: (d) => d.dia,
      texto: (d) => (d.dia === "2026-12-01" ? "mar 1/12" : "lun 30/11"),
    }
    expect(agruparFilas(dias, columna, true).map((g) => `${g.clave}:${g.filas.length}`)).toEqual([
      "mar 1/12:1",
      "lun 30/11:2",
      "Sin dato:1",
    ])
    // Sin ordenar por esa columna, de la A a la Z por su texto.
    expect(agruparFilas(dias, columna).map((g) => g.clave)).toEqual(["lun 30/11", "mar 1/12", "Sin dato"])
  })
  it("suma y media de lo dado, sin contar vacíos", () => {
    expect(calcularTotales(filas, col)).toEqual({ horas: 20, importe: 45.125 })
    expect(calcularTotales([filas[1]], col).horas).toBeNull()
  })
})

describe("columnas (TA13, TA25, TA26, TA30)", () => {
  it("orden de la persona, con las columnas nuevas al final", () => {
    expect(idsEnOrden(ids, ["fecha", "obra", "vieja"])).toEqual(["fecha", "obra", "horas", "importe", "estado"])
  })
  it("primero las fijas; la primera de fábrica no se oculta", () => {
    const e = { ...COLUMNAS_VACIAS, ocultas: ["obra", "horas"], fijas: ["estado"] }
    expect(columnasAPintar(col, e).map((c) => `${c.columna.id}${c.fija ? "*" : ""}`)).toEqual(["obra*", "estado*", "importe", "fecha"])
  })
  it("como mucho tres fijas; la primera no se suelta", () => {
    let e = { ...COLUMNAS_VACIAS }
    e = { ...e, fijas: alternarFija(ids, e, "horas") }
    e = { ...e, fijas: alternarFija(ids, e, "fecha") }
    expect(alternarFija(ids, e, "estado")).toEqual(["horas", "fecha"])
    expect(alternarFija(ids, e, "obra")).toEqual(["horas", "fecha"])
    expect(alternarFija(ids, e, "horas")).toEqual(["fecha"])
  })
  it("fijas de fábrica: no cuentan como cambio, y soltarlas sí (GRL-1000)", () => {
    const fabrica = { ...COLUMNAS_VACIAS, fijas: ["estado"] }
    expect(hayCambiosColumnas(fabrica, ids, [], ["estado"])).toBe(false)
    expect(hayCambiosColumnas(COLUMNAS_VACIAS, ids, [], ["estado"])).toBe(true)
    // La primera va siempre fija: declararla no cambia nada.
    expect(hayCambiosColumnas(COLUMNAS_VACIAS, ids, [], ["obra"])).toBe(false)
  })
  it("una fija no se quita por falta de ancho (GRL-1000)", () => {
    const quitadas = new Set(["estado", "horas", "importe"])
    expect(columnasAPintar(col, { ...COLUMNAS_VACIAS, fijas: ["estado"] }, quitadas).map((c) => c.columna.id)).toEqual(["obra", "estado", "fecha"])
  })
  it("solo se pegan las fijas que dejan sitio al resto; la primera, siempre (GRL-1000)", () => {
    expect(cuantasPegadas([180, 480, 340], 358)).toBe(1)
    expect(cuantasPegadas([96, 128], 358)).toBe(2)
    expect(cuantasPegadas([180, 480, 340], 1150)).toBe(2)
    expect(cuantasPegadas([180, 480, 340], 1400)).toBe(3)
    expect(cuantasPegadas([400], 358)).toBe(1)
    expect(cuantasPegadas([180, 480], 0)).toBe(2)
  })
  it("subir y bajar solo entre las de su clase", () => {
    expect(moverColumna(ids, COLUMNAS_VACIAS, "importe", -1)).toEqual(["obra", "importe", "horas", "fecha", "estado"])
    expect(moverColumna(ids, COLUMNAS_VACIAS, "horas", -1)).toEqual(ids)
  })
  it("arrastrar delante o detrás de otra", () => {
    expect(llevarColumna(ids, COLUMNAS_VACIAS, "estado", "horas", "antes")).toEqual(["obra", "estado", "horas", "importe", "fecha"])
    expect(llevarColumna(ids, COLUMNAS_VACIAS, "estado", "obra", "antes")).toEqual(ids)
  })
  it("solo hay algo que restablecer si se ha cambiado", () => {
    expect(hayCambiosVista(VISTA_VACIA)).toBe(false)
    expect(hayCambiosVista({ ...VISTA_VACIA, grupo: "estado" })).toBe(true)
    const fabrica = vistaDeFabrica({ grupo: "estado", plegados: ["Validada"] })
    expect(hayCambiosVista({ ...fabrica, plegados: ["Validada"] }, fabrica)).toBe(false)
    expect(hayCambiosVista({ ...fabrica, grupo: null }, fabrica)).toBe(true)
    expect(hayCambiosVista({ ...fabrica, filtros: { obra: { tipo: "texto", texto: "" } } }, fabrica)).toBe(false)
    expect(hayCambiosColumnas(COLUMNAS_VACIAS, ids)).toBe(false)
    expect(hayCambiosColumnas({ ...COLUMNAS_VACIAS, orden: ids }, ids)).toBe(false)
    expect(hayCambiosColumnas({ ...COLUMNAS_VACIAS, ocultas: ["fecha"] }, ids, ["fecha"])).toBe(false)
    expect(hayCambiosColumnas({ ...COLUMNAS_VACIAS, anchos: { obra: 200 } }, ids)).toBe(true)
  })
})

describe("esNegativo (GRL-1053)", () => {
  it("solo los números por debajo de cero en columnas de número o de importe", () => {
    expect(esNegativo("numero", -0.5)).toBe(true)
    expect(esNegativo("importe", -120)).toBe(true)
    expect(esNegativo("importe", 0)).toBe(false)
    expect(esNegativo("numero", 3)).toBe(false)
    expect(esNegativo("numero", null)).toBe(false)
    expect(esNegativo("numero", Number.NaN)).toBe(false)
    expect(esNegativo("texto", -1)).toBe(false)
    expect(esNegativo("numero", "-3")).toBe(false)
  })
})
