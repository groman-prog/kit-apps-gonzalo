import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { crc32, crearXlsx, letraColumna, nombreArchivo, nombreHoja, serieExcel } from "./excel"

describe("exportar a Excel (TA28)", () => {
  it("piezas básicas", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926)
    expect([letraColumna(0), letraColumna(25), letraColumna(26), letraColumna(701)]).toEqual(["A", "Z", "AA", "ZZ"])
    expect(serieExcel("2026-12-05")).toBe(46361)
    expect(serieExcel("no")).toBeNull()
    expect(nombreHoja("Horas [nov/dic]")).toBe("Horas  nov dic")
    expect(nombreArchivo("Validar: nov", new Date("2026-12-05T10:00:00Z"))).toBe("Validar  nov 2026-12-05.xlsx")
  })

  it("es un zip que se abre, con cifras como números, fechas como fechas y textos escapados", () => {
    const datos = crearXlsx({
      nombre: "Prueba",
      columnas: [
        { titulo: "Obra", tipo: "texto" },
        { titulo: "Horas", tipo: "numero" },
        { titulo: "Importe", tipo: "importe" },
        { titulo: "Fecha", tipo: "fecha" },
      ],
      filas: [
        ["Nave <Ejemplo> & Cía", 8, 100.5, "2026-12-05"],
        ["Ñandú", null, 0, null],
      ],
    })
    expect(datos[0]).toBe(0x50)
    expect(datos[1]).toBe(0x4b)
    const dir = mkdtempSync(join(tmpdir(), "xlsx-"))
    const archivo = join(dir, "p.xlsx")
    writeFileSync(archivo, datos)
    let hoja: string
    try {
      execFileSync("unzip", ["-q", "-o", archivo, "-d", dir])
      hoja = readFileSync(join(dir, "xl/worksheets/sheet1.xml"), "utf8")
    } catch {
      // Sin unzip en la máquina: basta con que el zip tenga sus partes con nombre.
      const texto = new TextDecoder().decode(datos)
      expect(texto).toContain("xl/worksheets/sheet1.xml")
      hoja = texto
    }
    expect(hoja).toContain("Nave &lt;Ejemplo&gt; &amp; Cía")
    expect(hoja).toContain('<c r="B2" s="4"><v>8</v></c>')
    expect(hoja).toContain('<c r="C2" s="2"><v>100.5</v></c>')
    expect(hoja).toContain('<c r="D2" s="3"><v>46361</v></c>')
    expect(hoja).toContain("Ñandú")
    expect(hoja).not.toContain('r="B3"')
  })
})
