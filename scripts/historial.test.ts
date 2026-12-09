import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const paquete = JSON.parse(readFileSync("package.json", "utf8")) as { version: string }
const historial = readFileSync("CHANGELOG.md", "utf8")
const GUION = join(process.cwd(), "scripts/probar-en-apps.sh")

describe("historial de cambios y prueba en las apps (GRL-930)", () => {
  it("la versión de package.json tiene su apartado en el historial", () => {
    const apartados = [...historial.matchAll(/^## (\d+\.\d+\.\d+)/gm)].map((m) => m[1])
    expect(apartados).toContain(paquete.version)
  })

  it("lo más nuevo va arriba", () => {
    const versiones = [...historial.matchAll(/^## (\d+)\.(\d+)\.(\d+)/gm)].map(
      (m) => Number(m[1]) * 1e6 + Number(m[2]) * 1e3 + Number(m[3]),
    )
    expect(versiones).toEqual([...versiones].sort((a, b) => b - a))
  })

  it("el guion de probar en las apps está bien escrito y rechaza lo que no entiende", () => {
    expect(spawnSync("bash", ["-n", GUION]).status).toBe(0)
    const r = spawnSync("bash", [GUION, "--otra-cosa"], { encoding: "utf8" })
    expect(r.status).toBe(2)
    expect(r.stderr).toContain("Uso:")
  })
})
