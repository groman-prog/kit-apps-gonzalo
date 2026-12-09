import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, expect, it } from "vitest"
import { comprobarApp } from "./base-comprobar"
import { type Comun, comprobarComunes, estadoDe, huella, leerManifiesto, manifiestoDelKit, sincronizar } from "./base-comunes"

const VIGENTE = readFileSync(join(process.cwd(), "base/bloque-base.md"), "utf8")

function carpeta(archivos: Record<string, string>) {
  const raiz = mkdtempSync(join(tmpdir(), "comunes-"))
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
    writeFileSync(join(raiz, ruta), texto)
  }
  return raiz
}

const VIEJA = "# Guía\nversión vieja\n"
const kit = carpeta({ "docs/guia.md": "# Guía\nversión nueva\n", "base/comunes/dependabot.yml": "version: 2\n" })
const LISTA: Comun[] = [
  { archivo: "docs/guia.md", origen: "docs/guia.md", anteriores: [huella(VIEJA)] },
  { archivo: ".github/dependabot.yml", origen: "base/comunes/dependabot.yml", anteriores: [] },
]

describe("lo común de las apps (GRL-929)", () => {
  it("la huella no cambia con el fin de línea de Windows", () => {
    expect(huella("a\r\nb\n")).toBe(huella("a\nb\n"))
  })

  it("igual, atrasado, cambiado a mano o falta", () => {
    expect(estadoDe("x", "x", [])).toBe("igual")
    expect(estadoDe(VIEJA, "nueva", [huella(VIEJA)])).toBe("atrasado")
    expect(estadoDe("tocada a mano", "nueva", [huella(VIEJA)])).toBe("cambiado")
    expect(estadoDe(null, "nueva", [])).toBe("falta")
  })

  it("atrasado da aviso; cambiado a mano y falta dan rojo", () => {
    const app = carpeta({ "docs/guia.md": VIEJA })
    const r = comprobarComunes(app, kit, LISTA)
    expect(r.avisos).toEqual([expect.stringContaining("docs/guia.md  [comunes-al-dia] Se ha quedado atrás")])
    expect(r.hallazgos.map((h) => [h.archivo, h.motivo.split(".")[0]])).toEqual([[".github/dependabot.yml", "Falta"]])

    const tocada = carpeta({ "docs/guia.md": "# Guía\nmi cambio\n", ".github/dependabot.yml": "version: 2\n" })
    const t = comprobarComunes(tocada, kit, LISTA)
    expect(t.avisos).toEqual([])
    expect(t.hallazgos).toEqual([expect.objectContaining({ regla: "comunes-al-dia", archivo: "docs/guia.md" })])
  })

  it("un común nuevo que falta da aviso, no rojo", () => {
    const app = carpeta({ "docs/guia.md": "# Guía\nversión nueva\n" })
    const r = comprobarComunes(app, kit, [LISTA[0], { ...LISTA[1], nuevo: true }])
    expect(r.hallazgos).toEqual([])
    expect(r.avisos).toEqual([expect.stringContaining(".github/dependabot.yml  [comunes-al-dia] Es nuevo en el kit")])
    expect(leerManifiesto('{"comunes":[{"archivo":"a","origen":"b","nuevo":true}]}')[0].nuevo).toBe(true)
    expect(() => leerManifiesto('{"comunes":[{"archivo":"a","origen":"b","nuevo":"sí"}]}')).toThrow(/nuevo/)
  })

  it("sincronizar copia solo lo que no está igual y después todo está en orden", () => {
    const app = carpeta({ "docs/guia.md": VIEJA })
    expect(sincronizar(app, kit, LISTA)).toEqual(["docs/guia.md", ".github/dependabot.yml"])
    expect(sincronizar(app, kit, LISTA)).toEqual([])
    expect(comprobarComunes(app, kit, LISTA)).toEqual({ hallazgos: [], avisos: [] })
  })

  it("«Sigue la Base» suma la regla y admite excepción con fecha", () => {
    const agentes = `# App\n\n${VIGENTE}\n`
    const excepcion = JSON.stringify({
      excepciones: [{ regla: "comunes-al-dia", archivo: ".github/dependabot.yml", motivo: "x", aprobada_por: "Gonzalo, 2026-12-09", caduca: "2026-12-31" }],
    })
    const app = carpeta({ "AGENTS.md": agentes, "docs/guia.md": VIEJA, "base.excepciones.json": excepcion })
    const r = comprobarApp(app, VIGENTE, "2026-12-09", undefined, { kit, lista: LISTA })
    expect(r.hallazgos).toEqual([])
    expect(r.apartados.map((h) => h.archivo)).toEqual([".github/dependabot.yml"])
    expect(r.avisos).toHaveLength(1)
  })

  it("rechaza un manifiesto con rutas que salen de la carpeta o huellas mal escritas", () => {
    expect(() => leerManifiesto('{"comunes":[{"archivo":"../fuera","origen":"a"}]}')).toThrow(/ruta de app/)
    expect(() => leerManifiesto('{"comunes":[{"archivo":"a","origen":"/etc/x"}]}')).toThrow(/ruta de kit/)
    expect(() => leerManifiesto('{"comunes":[{"archivo":"a","origen":"b","anteriores":["corta"]}]}')).toThrow(/sha256/)
    expect(() => leerManifiesto('{"otra":1}')).toThrow(/comunes/)
  })

  it("el manifiesto del kit es válido: cada origen existe y su huella actual no está entre las anteriores", () => {
    const lista = manifiestoDelKit(process.cwd())
    expect(lista.map((c) => c.archivo)).toContain("docs/guia.md")
    for (const c of lista) {
      expect(existsSync(join(process.cwd(), c.origen)), c.origen).toBe(true)
      expect(c.anteriores).not.toContain(huella(readFileSync(join(process.cwd(), c.origen), "utf8")))
    }
  })
})
