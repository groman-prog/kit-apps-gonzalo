import { spawnSync } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const GUION = join(process.cwd(), "scripts/tanda.sh")

function git(cwd: string, ...args: string[]) {
  const r = spawnSync("git", ["-c", "user.name=Prueba", "-c", "user.email=prueba@example.invalid", ...args], { cwd, encoding: "utf8" })
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`)
  return r.stdout.trim()
}

/** Una app de prueba: un «origin» desnudo y su clon, con main y un archivo. */
function crearApp(carpeta: string, nombre: string, archivos: Record<string, string>) {
  const origen = join(carpeta, "origenes", `${nombre}.git`)
  mkdirSync(origen, { recursive: true })
  git(origen, "init", "-q", "--bare", "-b", "main")
  git(carpeta, "clone", "-q", origen, nombre)
  const dir = join(carpeta, nombre)
  for (const [ruta, texto] of Object.entries(archivos)) writeFileSync(join(dir, ruta), texto)
  git(dir, "add", "-A")
  git(dir, "commit", "-q", "-m", "inicio")
  git(dir, "push", "-q", "origin", "main")
  return dir
}

describe("tanda: el mismo cambio en las cuatro apps (GRL-929)", () => {
  it("está bien escrito", () => {
    expect(spawnSync("bash", ["-n", GUION]).status).toBe(0)
    expect(spawnSync("bash", ["-n", join(process.cwd(), "scripts/lint-cambiado.sh")]).status).toBe(0)
  })

  it("cambia y abre PR donde hay cambios, salta donde no hay y donde la rama tiene trabajo sin fusionar", () => {
    const carpeta = mkdtempSync(join(tmpdir(), "tanda-"))
    const a = crearApp(carpeta, "app-a", { marca: "1\n", "leeme.md": "a\n" })
    crearApp(carpeta, "app-b", { "leeme.md": "b\n" })
    const c = crearApp(carpeta, "app-c", { marca: "1\n", "leeme.md": "c\n" })
    // En app-c, la rama remota tiene un commit que no está en main: la tanda no la toca.
    git(c, "checkout", "-q", "-b", "rama-tanda")
    writeFileSync(join(c, "otro.md"), "trabajo sin fusionar\n")
    git(c, "add", "-A")
    git(c, "commit", "-q", "-m", "trabajo")
    git(c, "push", "-q", "origin", "rama-tanda")
    git(c, "checkout", "-q", "main")

    // gh de mentira: apunta lo que le piden y devuelve una dirección.
    const bin = join(carpeta, "bin")
    mkdirSync(bin)
    writeFileSync(join(bin, "gh"), `#!/usr/bin/env bash\necho "$*" >> "${carpeta}/gh.log"\ncase "$*" in *state=open*) echo "";; *) echo "PR: https://example.invalid/pr/1";; esac\n`)
    chmodSync(join(bin, "gh"), 0o755)
    const cuerpo = join(carpeta, "cuerpo.md")
    writeFileSync(cuerpo, "Fixes GRL-929\n")

    const r = spawnSync(
      "bash",
      [GUION, "--rama", "rama-tanda", "--titulo", "GRL-929: prueba", "--cuerpo", cuerpo, "--repos", "app-a app-b app-c", "--", "[ -f marca ] && echo hola > nuevo.md || true"],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${bin}:${process.env.PATH}`,
          TANDA_CARPETA: carpeta,
          GIT_AUTHOR_NAME: "Prueba",
          GIT_AUTHOR_EMAIL: "prueba@example.invalid",
          GIT_COMMITTER_NAME: "Prueba",
          GIT_COMMITTER_EMAIL: "prueba@example.invalid",
        },
      },
    )
    expect(r.status, r.stdout + r.stderr).toBe(0)
    expect(r.stdout).toContain("app-a: PR: https://example.invalid/pr/1")
    expect(r.stdout).toContain("app-b: sin cambios")
    expect(r.stdout).toContain("app-c: SALTA: la rama rama-tanda tiene trabajo sin fusionar en app-c.")

    // En app-a la rama está subida con el cambio y main no se ha tocado.
    expect(git(a, "ls-remote", "origin", "rama-tanda")).not.toBe("")
    expect(git(a, "show", "origin/rama-tanda:nuevo.md")).toBe("hola")
    expect(git(a, "log", "--format=%s", "-1", "origin/main")).toBe("inicio")
    const llamadas = readFileSync(join(carpeta, "gh.log"), "utf8")
    expect(llamadas).toContain("repos/groman-prog/app-a/pulls -f title=GRL-929: prueba -f head=rama-tanda -f base=main -F draft=true")
    expect(existsSync(join(carpeta, "app-c", "nuevo.md"))).toBe(false)
  })

  it("nunca trabaja en main", () => {
    const cuerpo = join(mkdtempSync(join(tmpdir(), "tanda-")), "c.md")
    writeFileSync(cuerpo, "x")
    const r = spawnSync("bash", [GUION, "--rama", "main", "--titulo", "t", "--cuerpo", cuerpo, "--", "true"], { encoding: "utf8" })
    expect(r.status).toBe(2)
    expect(r.stderr).toContain("nunca trabaja en main")
  })
})
