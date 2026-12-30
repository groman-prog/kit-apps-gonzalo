// Carga y guarda lo que la persona cambia en una tabla (TA31). Pinta al instante con la copia local y después
// manda lo que hay en el almacén de la app. Guarda medio segundo después del último cambio.
import { useCallback, useEffect, useRef, useState } from "react"
import { VISTA_VACIA, hayCambiosColumnas, hayCambiosVista, type EstadoVista } from "./logica.js"
import {
  PREFERENCIA_VACIA,
  almacenNavegador,
  claveLocal,
  clavePreferencia,
  escribirLocal,
  leerLocal,
  leerPreferencia,
  preferenciaParaGuardar,
  type AlmacenPreferencias,
  type PreferenciaTabla,
} from "./preferencias.js"

export const ESPERA_GUARDADO_MS = 500

const SIN_FIJAS: readonly string[] = []
const lista = (texto: string) => (texto ? texto.split("|") : [])

export function usePreferenciaTabla({
  idTabla,
  ids,
  ocultasFabrica,
  fijasFabrica = SIN_FIJAS,
  vistaFabrica = VISTA_VACIA,
  almacen = almacenNavegador,
  alFallar,
}: {
  idTabla: string
  ids: readonly string[]
  ocultasFabrica: readonly string[]
  /** Columnas fijas de partida, además de la primera (GRL-1000). */
  fijasFabrica?: readonly string[]
  /** Vista de partida y a la que vuelve «Restablecer vista». */
  vistaFabrica?: EstadoVista
  almacen?: AlmacenPreferencias
  alFallar?: (error: unknown) => void
}): [PreferenciaTabla, (cambio: (p: PreferenciaTabla) => PreferenciaTabla) => void] {
  const clave = clavePreferencia(idTabla)
  const vistaTexto = JSON.stringify(vistaFabrica)
  const [pref, setPref] = useState<PreferenciaTabla>(() => ({ vista: vistaFabrica, columnas: { ...PREFERENCIA_VACIA.columnas, ocultas: [...ocultasFabrica], fijas: [...fijasFabrica] } }))
  const usuario = useRef<string | null>(null)
  const listo = useRef(false)
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendiente = useRef<(() => void) | null>(null)
  const idsTexto = ids.join("|")
  const ocultasTexto = ocultasFabrica.join("|")
  const fijasTexto = fijasFabrica.join("|")

  const conFabrica = useCallback(
    (valor: unknown): PreferenciaTabla => {
      const p = leerPreferencia(valor, idsTexto.split("|"))
      const tiene = (k: string) => typeof valor === "object" && valor !== null && k in valor
      return {
        vista: tiene("vista") ? p.vista : (JSON.parse(vistaTexto) as EstadoVista),
        columnas: tiene("columnas") ? p.columnas : { ...p.columnas, ocultas: lista(ocultasTexto), fijas: lista(fijasTexto) },
      }
    },
    [idsTexto, ocultasTexto, fijasTexto, vistaTexto],
  )

  useEffect(() => {
    let vivo = true
    listo.current = false
    void (async () => {
      try {
        usuario.current = await almacen.usuario()
        const local = leerLocal(claveLocal(clave, usuario.current))
        if (vivo && local) setPref(conFabrica(local))
        const remoto = await almacen.leer(clave)
        if (!vivo) return
        if (remoto !== null && remoto !== undefined) {
          setPref(conFabrica(remoto))
          escribirLocal(claveLocal(clave, usuario.current), remoto)
        }
      } catch (error) {
        alFallar?.(error)
      } finally {
        if (vivo) listo.current = true
      }
    })()
    return () => {
      vivo = false
    }
  }, [almacen, clave, conFabrica, alFallar])

  const cambiar = useCallback(
    (cambio: (p: PreferenciaTabla) => PreferenciaTabla) => {
      setPref((anterior) => {
        const nueva = cambio(anterior)
        if (temporizador.current) clearTimeout(temporizador.current)
        pendiente.current = () => {
          pendiente.current = null
          const aGuardar = preferenciaParaGuardar(nueva)
          const vacia = !hayCambiosVista(aGuardar.vista, JSON.parse(vistaTexto) as EstadoVista) && !hayCambiosColumnas(aGuardar.columnas, idsTexto.split("|"), lista(ocultasTexto), lista(fijasTexto))
          escribirLocal(claveLocal(clave, usuario.current), vacia ? null : aGuardar)
          const hecho = vacia && almacen.borrar ? almacen.borrar(clave) : almacen.guardar(clave, vacia ? null : aGuardar)
          hecho.catch((error) => alFallar?.(error))
        }
        temporizador.current = setTimeout(() => pendiente.current?.(), ESPERA_GUARDADO_MS)
        return nueva
      })
    },
    [almacen, clave, idsTexto, ocultasTexto, fijasTexto, vistaTexto, alFallar],
  )

  // Al salir de la pantalla, lo que faltaba por guardar se guarda ya.
  useEffect(
    () => () => {
      if (temporizador.current) clearTimeout(temporizador.current)
      pendiente.current?.()
    },
    [],
  )

  return [pref, cambiar]
}
