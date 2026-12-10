// Progreso de la copia en memoria, para las pruebas de las apps y del kit (en producción va en la tabla copias_progreso).
import type { Progreso, TablaHecha } from "./copia.js"

export function progresoEnMemoria(): Progreso & { tablas: Map<string, TablaHecha[]> } {
  const tablas = new Map<string, TablaHecha[]>()
  const archivos = new Map<string, { nuevos: number; objetos: number }>()
  return {
    tablas,
    async tablasHechas(fecha: string) {
      return tablas.get(fecha) ?? []
    },
    async anotarTabla(fecha: string, t: TablaHecha) {
      tablas.set(fecha, [...(tablas.get(fecha) ?? []).filter((x) => x.tabla !== t.tabla), t])
    },
    async sumarArchivos(fecha: string, nuevos: number, objetos: number) {
      const a = archivos.get(fecha) ?? { nuevos: 0, objetos: 0 }
      const s = { nuevos: a.nuevos + nuevos, objetos: a.objetos + objetos }
      archivos.set(fecha, s)
      return s
    },
  }
}
