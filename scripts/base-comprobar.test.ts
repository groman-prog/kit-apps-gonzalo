import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  aplicarExcepciones,
  avisoDeBloqueAnterior,
  BASE_ANTERIOR_HASTA,
  comprobarApp,
  comprobarBloque,
  dialogosEnTexto,
  esGenerado,
  hoyEnMadrid,
  leerExcepciones,
  sesionDeMentiraEnTexto,
} from "./base-comprobar"
import { manifiestoDelKit } from "./base-comunes"

const VIGENTE = readFileSync(join(process.cwd(), "base/bloque-base.md"), "utf8")
const ANTERIOR = readFileSync(join(process.cwd(), "base/bloque-base-anterior.md"), "utf8")
const HOY = "2026-12-05"

function agentes(bloque = VIGENTE) {
  return `# App de ejemplo\n\nAlgo propio.\n\n${bloque}\n## Lo propio de la app\n`
}

/** Los archivos comunes del kit (GRL-929), tal cual: una app al día los tiene iguales. */
const COMUNES = Object.fromEntries(
  manifiestoDelKit(process.cwd()).map((c) => [c.archivo, readFileSync(join(process.cwd(), c.origen), "utf8")]),
)

function app(archivos: Record<string, string>) {
  const raiz = mkdtempSync(join(tmpdir(), "base-"))
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
    writeFileSync(join(raiz, ruta), texto)
  }
  return raiz
}

describe("base comprobar: bloque BASE (GRL-827)", () => {
  it("igual al vigente: en orden", () => {
    expect(comprobarBloque(agentes(), VIGENTE)).toEqual([])
  })

  it("sin AGENTS.md, sin bloque, con dos o sin cerrar: rojo", () => {
    expect(comprobarBloque(null, VIGENTE)[0].motivo).toContain("No hay AGENTS.md")
    expect(comprobarBloque("# App\n", VIGENTE)[0].motivo).toContain("No tiene el bloque BASE (vigente: v2)")
    expect(comprobarBloque(agentes(VIGENTE + "\n" + VIGENTE), VIGENTE)[0].motivo).toContain("más de un")
    const abierto = VIGENTE.replace("<!-- BASE:END -->", "")
    expect(comprobarBloque(agentes(abierto), VIGENTE)[0].motivo).toContain("no se cierra")
  })

  it("otra versión u otra letra: rojo, con la línea donde cambia", () => {
    const v0 = VIGENTE.replace("BASE:BEGIN v2", "BASE:BEGIN v0")
    expect(comprobarBloque(agentes(v0), VIGENTE)[0].motivo).toBe(
      "La Base de esta app es la v0 y la vigente es la v2.",
    )
    const cambiado = VIGENTE.replace("## Base común", "## Base comun")
    const [h] = comprobarBloque(agentes(cambiado), VIGENTE)
    expect(h.regla).toBe("bloque-base")
    expect(h.linea).toBe(6) // la segunda línea del bloque, que empieza en la 5
  })
})

describe("base comprobar: la versión anterior, con plazo (GRL-928)", () => {
  const previo = (hoy: string) => ({ texto: ANTERIOR, hasta: "2026-12-31", hoy })

  it("el kit guarda la anterior: es la v1 y la vigente, la v2", () => {
    expect(ANTERIOR).toContain("<!-- BASE:BEGIN v1.")
    expect(VIGENTE).toContain("<!-- BASE:BEGIN v2.")
  })

  it("la anterior, igual letra a letra y dentro de plazo: en orden, con aviso", () => {
    expect(comprobarBloque(agentes(ANTERIOR), VIGENTE, previo("2026-12-31"))).toEqual([])
    expect(avisoDeBloqueAnterior(agentes(ANTERIOR), previo("2026-12-09"))).toBe(
      "La Base de esta app es la v1, la anterior. Se admite hasta el 2026-12-31: ponla al día antes.",
    )
    // La vigente no da aviso.
    expect(avisoDeBloqueAnterior(agentes(), previo("2026-12-09"))).toBeNull()
  })

  it("pasado el plazo, o con otra letra, o sin anterior: rojo", () => {
    expect(comprobarBloque(agentes(ANTERIOR), VIGENTE, previo("2027-01-01"))[0].motivo).toBe(
      "La Base de esta app es la v1 y la vigente es la v2.",
    )
    const tocada = ANTERIOR.replace("## Base común", "## Base comun")
    expect(comprobarBloque(agentes(tocada), VIGENTE, previo("2026-12-09"))).toHaveLength(1)
    expect(comprobarBloque(agentes(ANTERIOR), VIGENTE)).toHaveLength(1)
  })

  it("comprobarApp devuelve el aviso; desde la línea de órdenes, verde o rojo según el plazo", () => {
    const raiz = app({ ...COMUNES, "AGENTS.md": agentes(ANTERIOR), "src/a.tsx": "export const a = 1\n" })
    const r = comprobarApp(raiz, VIGENTE, "2026-12-09", { texto: ANTERIOR, hasta: "2026-12-31" })
    expect(r.hallazgos).toEqual([])
    expect(r.avisos).toEqual([expect.stringContaining("Aviso  AGENTS.md  [bloque-base] La Base de esta app es la v1")])

    const cli = spawnSync("bun", ["scripts/base-comprobar.ts", raiz], { encoding: "utf8" })
    if (hoyEnMadrid() <= BASE_ANTERIOR_HASTA) {
      expect(cli.status, cli.stdout + cli.stderr).toBe(0)
      expect(cli.stdout).toContain("Se admite hasta el")
    } else {
      expect(cli.status).toBe(1)
    }
  })
})

describe("base comprobar: alert, confirm y prompt (GRL-827)", () => {
  it("encuentra los del navegador", () => {
    const texto = [
      "if (!window.confirm('¿Seguro?')) return",
      "alert(`Hecho`)",
      "const x = prompt ('nombre')",
      "globalThis.alert(1)",
    ].join("\n")
    expect(dialogosEnTexto("src/a.tsx", texto).map((h) => [h.linea, h.motivo])).toEqual([
      [1, "Usa confirm() del navegador. La Base pide AlertDialog o Dialog."],
      [2, "Usa alert() del navegador. La Base pide AlertDialog o Dialog."],
      [3, "Usa prompt() del navegador. La Base pide AlertDialog o Dialog."],
      [4, "Usa alert() del navegador. La Base pide AlertDialog o Dialog."],
    ])
  })

  it("no confunde otras cosas con ellos", () => {
    const texto = [
      "onConfirm()",
      "confirmar(texto)",
      "dialogo.confirm()",
      "const t = 'No uses confirm() aquí'",
      "// window.confirm('comentario')",
      " * alert() en un comentario de bloque",
      "toast.error('fallo') // alert(1)",
      "<AlertDialog open={abierto}>",
    ].join("\n")
    expect(dialogosEnTexto("src/a.tsx", texto)).toEqual([])
  })

  it("reconoce los archivos generados", () => {
    expect(esGenerado("/* eslint-disable */\n// This file is automatically generated by TanStack Router\n")).toBe(true)
    expect(esGenerado("export const a = 1\n")).toBe(false)
  })
})

describe("base comprobar: excepciones que caducan (GRL-827)", () => {
  const buena = {
    regla: "sin-dialogos-del-navegador",
    archivo: "src/a.tsx",
    motivo: "Se cambia con el formulario común.",
    aprobada_por: "Gonzalo, 2026-12-05",
    caduca: "2027-01-31",
  }

  it("sin archivo no hay excepciones; con una vigente, la lee", () => {
    expect(leerExcepciones(null, HOY)).toEqual({ excepciones: [], hallazgos: [] })
    expect(leerExcepciones(JSON.stringify({ excepciones: [buena] }), HOY).excepciones).toEqual([buena])
  })

  it("el día de la caducidad aún vale; el siguiente, rojo", () => {
    const texto = JSON.stringify({ excepciones: [buena] })
    expect(leerExcepciones(texto, "2027-01-31").hallazgos).toEqual([])
    const [h] = leerExcepciones(texto, "2027-02-01").hallazgos
    expect(h.motivo).toBe(
      "La excepción de sin-dialogos-del-navegador en src/a.tsx caducó el 2027-01-31: arréglalo o pide a Gonzalo otra fecha.",
    )
  })

  it("mal escritas: rojo", () => {
    const motivos = (excepciones: unknown) =>
      leerExcepciones(JSON.stringify({ excepciones }), HOY).hallazgos.map((h) => h.motivo)
    expect(leerExcepciones("{", HOY).hallazgos[0].motivo).toBe("No es un JSON válido.")
    expect(leerExcepciones("[]", HOY).hallazgos[0].motivo).toContain('{ "excepciones"')
    expect(motivos([{ ...buena, caduca: undefined, aprobada_por: " " }])).toEqual([
      "La excepción 1 no tiene: aprobada_por, caduca.",
    ])
    expect(motivos([{ ...buena, regla: "excepciones" }])[0]).toContain("no admite excepción")
    expect(motivos([{ ...buena, caduca: "31/01/2027" }])[0]).toContain("no es AAAA-MM-DD")
    expect(motivos([{ ...buena, caduca: "2027-02-30" }])[0]).toContain("no es AAAA-MM-DD")
  })

  it("aparta solo lo de su regla y su archivo, y avisa de las que sobran", () => {
    const h = (archivo: string) => ({ regla: "sin-dialogos-del-navegador", archivo, linea: 1, motivo: "x" })
    const otra = { ...buena, archivo: "src/b.tsx" }
    const r = aplicarExcepciones([h("src/a.tsx"), h("src/c.tsx")], [buena, otra])
    expect(r.quedan.map((x) => x.archivo)).toEqual(["src/c.tsx"])
    expect(r.apartados.map((x) => x.archivo)).toEqual(["src/a.tsx"])
    expect(r.sinUso).toEqual([otra])
  })
})

describe("base comprobar: una app entera (GRL-827)", () => {
  it("salta pruebas y generados, y aplica las excepciones", () => {
    const raiz = app({
      "AGENTS.md": agentes(),
      "src/a.tsx": "export const f = () => window.confirm('x')\n",
      "src/b.tsx": "export const g = () => alert('x')\n",
      "src/test/a.test.tsx": "window.confirm('en una prueba')\n",
      "src/c.test.ts": "alert('en una prueba')\n",
      "src/routeTree.gen.ts": "// This file is automatically generated\nalert('x')\n",
      "base.excepciones.json": JSON.stringify({
        excepciones: [
          {
            regla: "sin-dialogos-del-navegador",
            archivo: "src/a.tsx",
            motivo: "x",
            aprobada_por: "Gonzalo, 2026-12-05",
            caduca: "2027-01-31",
          },
        ],
      }),
    })
    const r = comprobarApp(raiz, VIGENTE, HOY)
    expect(r.hallazgos.map((h) => `${h.archivo}:${h.linea}`)).toEqual(["src/b.tsx:1"])
    expect(r.apartados.map((h) => h.archivo)).toEqual(["src/a.tsx"])
  })

  it("desde la línea de órdenes: 0 si todo en orden, 1 si no", () => {
    const limpia = app({ ...COMUNES, "AGENTS.md": agentes(), "src/a.tsx": "export const a = 1\n" })
    const ok = spawnSync("bun", ["scripts/base-comprobar.ts", limpia], { encoding: "utf8" })
    expect(ok.status, ok.stdout + ok.stderr).toBe(0)
    expect(ok.stdout).toContain("Base común: todo en orden.")

    const sucia = app({ "AGENTS.md": "# App\n", "src/a.tsx": "alert(1)\n" })
    const mal = spawnSync("bun", ["scripts/base-comprobar.ts", sucia], { encoding: "utf8" })
    expect(mal.status).toBe(1)
    expect(mal.stdout).toContain("AGENTS.md  [bloque-base]")
    expect(mal.stdout).toContain("src/a.tsx:1  [sin-dialogos-del-navegador]")
    expect(mal.stdout).toContain("base.excepciones.json")
  })

  it("la fecha de hoy es la de Madrid", () => {
    expect(hoyEnMadrid(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01")
  })

  it("los guiones de seguridad están bien escritos", () => {
    for (const guion of ["base/claves.sh", "base/piezas.sh"]) {
      const r = spawnSync("bash", ["-n", guion], { encoding: "utf8" })
      expect(r.status, r.stderr).toBe(0)
    }
  })
})

describe("base comprobar: la sesión de mentira no entra en la app (GRL-929)", () => {
  it("importarla desde src da rojo; un texto que la nombra, no", () => {
    expect(sesionDeMentiraEnTexto("src/a.ts", 'import { entrarConSesionDeMentira } from "kit-apps-gonzalo/e2e"')).toHaveLength(1)
    expect(sesionDeMentiraEnTexto("src/a.ts", "const m = await import('kit-apps-gonzalo/e2e')")).toHaveLength(1)
    expect(sesionDeMentiraEnTexto("src/a.ts", 'import { Tabla } from "kit-apps-gonzalo/tabla"')).toEqual([])
    expect(sesionDeMentiraEnTexto("src/a.ts", '// la de kit-apps-gonzalo/e2e solo en pruebas')).toEqual([])
  })

  it("en una app entera: src cuenta, e2e no", () => {
    const raiz = app({
      ...COMUNES,
      "AGENTS.md": agentes(),
      "src/lib/x.ts": 'export { capturar } from "kit-apps-gonzalo/e2e"\n',
      "e2e/comprobar.spec.ts": 'import { entrarConSesionDeMentira } from "kit-apps-gonzalo/e2e"\n',
    })
    const r = comprobarApp(raiz, VIGENTE, HOY)
    expect(r.hallazgos.filter((h) => h.regla === "sin-sesion-de-mentira").map((h) => h.archivo)).toEqual(["src/lib/x.ts"])
  })
})
