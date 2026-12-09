import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, expect, it } from "vitest"
import { manifiestoDelKit } from "./base-comunes"

const RAIZ = process.cwd()
const GUION = join(RAIZ, "base/ci.sh")
const PLANTILLA = readFileSync(join(RAIZ, "plantillas/base/base-comun.yml"), "utf8")
const VIGENTE = readFileSync(join(RAIZ, "base/bloque-base.md"), "utf8")
const COMUNES = Object.fromEntries(manifiestoDelKit(RAIZ).map((c) => [c.archivo, readFileSync(join(RAIZ, c.origen), "utf8")]))

function app(archivos: Record<string, string>) {
  const raiz = mkdtempSync(join(tmpdir(), "base-ci-"))
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
    writeFileSync(join(raiz, ruta), texto)
  }
  return raiz
}

function ci(control: string[], carpeta: string) {
  return spawnSync("bash", [GUION, ...control], { cwd: carpeta, encoding: "utf8" })
}

describe("base ci: la única entrada de los controles (GRL-927)", () => {
  it("está bien escrito", () => {
    const r = spawnSync("bash", ["-n", GUION], { encoding: "utf8" })
    expect(r.status, r.stderr).toBe(0)
  })

  it("sin control o con uno desconocido: sale con error y dice los que hay", () => {
    const vacia = app({})
    const sin = ci([], vacia)
    expect(sin.status).toBe(2)
    expect(sin.stderr).toContain("Controles: base seguridad.")
    const raro = ci(["otro"], vacia)
    expect(raro.status).toBe(2)
    expect(raro.stderr).toContain("Control desconocido: «otro».")
  })

  it("«base» en una app que sigue la Base: verde", () => {
    const limpia = app({ ...COMUNES, "AGENTS.md": `# App\n\n${VIGENTE}\n`, "src/a.tsx": "export const a = 1\n" })
    const r = ci(["base"], limpia)
    expect(r.status, r.stdout + r.stderr).toBe(0)
    expect(r.stdout).toContain("Sigue la Base: en verde")
    expect(r.stdout).toContain("Todo en verde.")
  })

  it("«base» en una app que no la sigue: rojo, y dice qué paso", () => {
    const sucia = app({ "AGENTS.md": "# App\n", "src/a.tsx": "alert(1)\n" })
    const r = ci(["base"], sucia)
    expect(r.status).toBe(1)
    expect(r.stdout).toContain("::error::Sigue la Base: en rojo")
    expect(r.stdout).toContain("En rojo: Sigue la Base")
  })
})

describe("plantilla base-comun.yml: se pega una vez (GRL-927)", () => {
  it("mantiene los dos nombres que lee el panel de Control Center", () => {
    expect(PLANTILLA).toContain("name: Sigue la Base")
    expect(PLANTILLA).toContain("name: Seguridad")
  })

  it("no decide nada: solo llama a base/ci.sh con controles que existen", () => {
    const llamadas = [...PLANTILLA.matchAll(/run: (.+)/g)].map((m) => m[1].trim())
    expect(llamadas).toEqual(["bash .kit-base/base/ci.sh base", "bash .kit-base/base/ci.sh seguridad"])
  })

  it("descarga el kit de main, sin guardar credenciales, y solo pide leer", () => {
    expect(PLANTILLA.match(/repository: groman-prog\/kit-apps-gonzalo/g)).toHaveLength(2)
    expect(PLANTILLA.match(/ref: main/g)).toHaveLength(2)
    expect(PLANTILLA.match(/persist-credentials: false/g)).toHaveLength(2)
    expect(PLANTILLA).toMatch(/permissions:\n {2}contents: read\n/)
  })
})
