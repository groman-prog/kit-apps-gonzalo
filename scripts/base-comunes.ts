// Lo común de las cuatro apps (GRL-929): los archivos que tienen que ser iguales en todas.
// La lista está en base/comunes.json. Cada archivo vive en el kit y se copia a cada app con
//   bun .kit-base/scripts/base-sincronizar.ts <carpeta de la app>
// «Sigue la Base» (scripts/base-comprobar.ts) mira cada uno:
// - igual que el del kit: en orden;
// - igual que una versión anterior del kit (su huella está en «anteriores»): aviso, la app se ha quedado atrás;
// - distinto de todas: rojo, alguien lo ha cambiado a mano en la app (los cambios se hacen en el kit);
// - que falta: rojo, salvo si el común es nuevo («nuevo»: true), que da aviso hasta que las cuatro apps lo tengan.
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import type { Hallazgo } from "./base-comprobar"

export type Comun = {
  /** Ruta en la app. */
  archivo: string
  /** Ruta en el kit. */
  origen: string
  /** Huellas (sha256) de las versiones anteriores del kit: con ellas la app sale con aviso, no en rojo. */
  anteriores: string[]
  /** Común recién añadido: mientras una app no lo tenga, aviso en vez de rojo. Se quita cuando las cuatro lo tienen. */
  nuevo?: boolean
}

export const REGLA_COMUNES = "comunes-al-dia"
export const ARCHIVO_MANIFIESTO = "base/comunes.json"
export const ORDEN_SINCRONIZAR = "bun .kit-base/scripts/base-sincronizar.ts ."

/** Huella de un texto, sin que cuente el fin de línea de Windows. */
export function huella(texto: string): string {
  return createHash("sha256").update(texto.replace(/\r\n/g, "\n")).digest("hex")
}

const RUTA_SEGURA = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[\w./-]+$/

/** Lee y valida base/comunes.json. Lanza un error si no tiene la forma esperada. */
export function leerManifiesto(texto: string): Comun[] {
  const datos = JSON.parse(texto) as { comunes?: unknown }
  if (!Array.isArray(datos?.comunes)) throw new Error('base/comunes.json debe ser { "comunes": [ … ] }.')
  return datos.comunes.map((c: Partial<Comun> | null, i) => {
    const n = `El común ${i + 1}`
    if (typeof c?.archivo !== "string" || !RUTA_SEGURA.test(c.archivo)) throw new Error(`${n} no tiene una ruta de app válida.`)
    if (typeof c.origen !== "string" || !RUTA_SEGURA.test(c.origen)) throw new Error(`${n} no tiene una ruta de kit válida.`)
    const anteriores = c.anteriores ?? []
    if (!Array.isArray(anteriores) || anteriores.some((h) => typeof h !== "string" || !/^[0-9a-f]{64}$/.test(h))) {
      throw new Error(`${n} tiene huellas anteriores que no son sha256.`)
    }
    if (c.nuevo !== undefined && typeof c.nuevo !== "boolean") throw new Error(`${n} tiene «nuevo» y no es true ni false.`)
    return { archivo: c.archivo, origen: c.origen, anteriores, ...(c.nuevo ? { nuevo: true } : {}) }
  })
}

export function manifiestoDelKit(kit: string): Comun[] {
  return leerManifiesto(readFileSync(join(kit, ARCHIVO_MANIFIESTO), "utf8"))
}

export type Estado = "igual" | "atrasado" | "cambiado" | "falta"

/** Cómo está un archivo común de la app frente al del kit. */
export function estadoDe(textoApp: string | null, textoKit: string, anteriores: string[]): Estado {
  if (textoApp === null) return "falta"
  const h = huella(textoApp)
  if (h === huella(textoKit)) return "igual"
  return anteriores.includes(h) ? "atrasado" : "cambiado"
}

function leer(ruta: string): string | null {
  return existsSync(ruta) ? readFileSync(ruta, "utf8") : null
}

/** Mira los archivos comunes de una app. Los atrasados (y los nuevos que faltan) dan aviso; los cambiados a mano o que faltan, hallazgo. */
export function comprobarComunes(app: string, kit: string, comunes: Comun[]): { hallazgos: Hallazgo[]; avisos: string[] } {
  const hallazgos: Hallazgo[] = []
  const avisos: string[] = []
  for (const c of comunes) {
    const estado = estadoDe(leer(join(app, c.archivo)), readFileSync(join(kit, c.origen), "utf8"), c.anteriores)
    if (estado === "atrasado") {
      avisos.push(`Aviso  ${c.archivo}  [${REGLA_COMUNES}] Se ha quedado atrás del kit. Ponlo al día con: ${ORDEN_SINCRONIZAR}`)
    } else if (estado === "cambiado") {
      hallazgos.push({
        regla: REGLA_COMUNES,
        archivo: c.archivo,
        linea: 0,
        motivo: `Es distinto del kit y de sus versiones anteriores: lo han cambiado a mano en la app. Los cambios se hacen en el kit (${c.origen}) y llegan a las cuatro con: ${ORDEN_SINCRONIZAR}`,
      })
    } else if (estado === "falta" && c.nuevo) {
      avisos.push(`Aviso  ${c.archivo}  [${REGLA_COMUNES}] Es nuevo en el kit y aún no está. Cópialo con: ${ORDEN_SINCRONIZAR}`)
    } else if (estado === "falta") {
      hallazgos.push({ regla: REGLA_COMUNES, archivo: c.archivo, linea: 0, motivo: `Falta. Cópialo con: ${ORDEN_SINCRONIZAR}` })
    }
  }
  return { hallazgos, avisos }
}

/** Copia a la app los archivos comunes que no estén iguales. Devuelve los que ha cambiado. */
export function sincronizar(app: string, kit: string, comunes: Comun[]): string[] {
  const cambiados: string[] = []
  for (const c of comunes) {
    const texto = readFileSync(join(kit, c.origen), "utf8")
    const destino = join(app, c.archivo)
    if (estadoDe(leer(destino), texto, c.anteriores) === "igual") continue
    mkdirSync(dirname(destino), { recursive: true })
    writeFileSync(destino, texto)
    cambiados.push(c.archivo)
  }
  return cambiados
}
