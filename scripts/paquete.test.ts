import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { PruebaKit, VERSION_PAQUETE } from "../paquete/compilado/prueba-kit.js"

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

  it("lo compilado está al día con el código", () => {
    const destino = mkdtempSync(join(tmpdir(), "paquete-"))
    execFileSync("bunx", ["tsc", "-p", "tsconfig.paquete.json", "--outDir", destino])
    for (const archivo of ["prueba-kit.js", "prueba-kit.d.ts"]) {
      expect(readFileSync(join(destino, archivo), "utf8")).toBe(
        readFileSync(join("paquete/compilado", archivo), "utf8"),
      )
    }
  })
})
