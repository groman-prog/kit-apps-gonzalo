import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { PruebaKit, VERSION_PAQUETE } from "../paquete/compilado/prueba-kit.js"
import { Tabla } from "../paquete/compilado/tabla/index.js"

const paquete = JSON.parse(readFileSync("package.json", "utf8")) as {
  version: string
  exports: Record<string, unknown>
  dependencies?: Record<string, string>
  peerDependencies: Record<string, string>
}

describe("paquete del kit (GRL-825)", () => {
  it("la pieza compilada se pinta", () => {
    const html = renderToStaticMarkup(createElement(PruebaKit))
    expect(html).toContain('data-kit="prueba"')
    expect(html).toContain(`Pieza del kit, versión ${VERSION_PAQUETE}.`)
  })

  it("la versión de la pieza es la del paquete", () => {
    expect(VERSION_PAQUETE).toBe(paquete.version)
  })

  it("React lo pone la app: el paquete no trae dependencias propias", () => {
    expect(paquete.dependencies).toBeUndefined()
    expect(Object.keys(paquete.peerDependencies).sort()).toEqual(["react", "react-dom"])
  })

  it("expone la pieza con sus tipos y deja las fuentes a la vista", () => {
    expect(paquete.exports["./prueba"]).toEqual({
      types: "./paquete/compilado/prueba-kit.d.ts",
      import: "./paquete/compilado/prueba-kit.js",
    })
    expect(paquete.exports["./public/*"]).toBe("./public/*")
  })

  it("expone el aviso de versión nueva con sus tipos (GRL-1003)", () => {
    expect(paquete.exports["./version"]).toEqual({
      types: "./paquete/compilado/version/index.d.ts",
      import: "./paquete/compilado/version/index.js",
    })
  })

  it("expone la tabla y el formulario comunes con sus tipos (GRL-837)", () => {
    for (const pieza of ["tabla", "formulario"])
      expect(paquete.exports[`./${pieza}`]).toEqual({
        types: `./paquete/compilado/${pieza}/index.d.ts`,
        import: `./paquete/compilado/${pieza}/index.js`,
      })
  })

  it("la tabla compilada se pinta en el servidor, con cabecera y total", () => {
    const filas = [
      { id: "a", obra: "Nave Ejemplo", horas: 8 },
      { id: "b", obra: "Bloque Norte", horas: 6.5 },
    ]
    const html = renderToStaticMarkup(
      createElement(Tabla<(typeof filas)[number]>, {
        id: "prueba",
        titulo: "Prueba",
        filas,
        idFila: (f) => f.id,
        columnas: [
          { id: "obra", titulo: "Obra", tipo: "texto", valor: (f) => f.obra },
          { id: "horas", titulo: "Horas", tipo: "numero", valor: (f) => f.horas, total: "suma" },
        ],
      }),
    )
    expect(html).toContain('data-kit="tabla"')
    expect(html).toContain("<thead")
    expect(html).toContain("Nave Ejemplo")
    expect(html).toContain("14,5")
  })

  it("lo compilado está al día con el código", () => {
    const destino = mkdtempSync(join(tmpdir(), "paquete-"))
    execFileSync("bunx", ["tsc", "-p", "tsconfig.paquete.json", "--outDir", destino])
    const generados = listar(destino)
    expect(generados).toEqual(listar("paquete/compilado"))
    expect(generados).toContain("tabla/index.js")
    for (const archivo of generados) {
      expect(readFileSync(join(destino, archivo), "utf8"), archivo).toBe(
        readFileSync(join("paquete/compilado", archivo), "utf8"),
      )
    }
  })
})

function listar(raiz: string, dir = raiz): string[] {
  return readdirSync(dir)
    .flatMap((n) => (statSync(join(dir, n)).isDirectory() ? listar(raiz, join(dir, n)) : [relative(raiz, join(dir, n))]))
    .sort()
}
