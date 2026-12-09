import { describe, expect, it, vi } from "vitest"

import { crearConsultasReportes, type ClienteReportes } from "./index"

function clienteDeMentira(filas: Record<string, unknown[]>, rpc = vi.fn(async () => ({ data: "id-nuevo", error: null }))) {
  const cliente: ClienteReportes = {
    from: (tabla) => ({
      select: () => ({
        order: () => ({ limit: async () => ({ data: filas[tabla] ?? [], error: null }) }),
      }),
    }),
    rpc,
  }
  return { cliente, rpc }
}

describe("consultas de reportes (GRL-931)", () => {
  it("lee los reportes con su hilo", async () => {
    const { cliente } = clienteDeMentira({
      reporte: [
        { id: "r1", tipo: "mejora", texto: "Otro filtro", pantalla: "/", estado: "nuevo", respuesta: null, respondido_en: null, creado: "2026-12-01T10:00:00Z" },
      ],
      reporte_mensaje: [{ id: "m1", reporte_id: "r1", de: "admin", texto: "Lo miro", creado: "2026-12-01T11:00:00Z" }],
    })
    const [r] = await crearConsultasReportes(cliente).leerMisReportes()
    expect(r?.tipo).toBe("mejora")
    expect(r?.mensajes).toEqual([{ id: "m1", de: "admin", texto: "Lo miro", creado: "2026-12-01T11:00:00Z" }])
  })

  it("si la base falla, da un texto para la persona", async () => {
    const cliente: ClienteReportes = {
      from: () => ({ select: () => ({ order: () => ({ limit: async () => ({ data: null, error: { message: "x" } }) }) }) }),
      rpc: vi.fn(),
    }
    await expect(crearConsultasReportes(cliente).leerMisReportes()).rejects.toThrow("No se han podido leer tus reportes.")
  })

  it("crea el reporte con la función de la base y sus argumentos", async () => {
    const { cliente, rpc } = clienteDeMentira({})
    const id = await crearConsultasReportes(cliente).crearReporte({ tipo: "fallo", texto: "No guarda", pantalla: "/x", navegador: null })
    expect(id).toBe("id-nuevo")
    expect(rpc).toHaveBeenCalledWith("crear_reporte", { _tipo: "fallo", _texto: "No guarda", _pantalla: "/x", _navegador: null })
  })

  it("escribe en el hilo y lanza el error de la base", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { message: "Este reporte está cerrado." } }))
    const { cliente } = clienteDeMentira({}, rpc)
    await expect(crearConsultasReportes(cliente).escribirMensaje("r1", "Hola")).rejects.toEqual({ message: "Este reporte está cerrado." })
    expect(rpc).toHaveBeenCalledWith("escribir_mensaje_reporte", { _reporte_id: "r1", _texto: "Hola" })
  })

  it("apunta la entrada una sola vez por carga y no se queja si falla", async () => {
    const rpc = vi.fn(async () => {
      throw new Error("sin red")
    })
    const { cliente } = clienteDeMentira({}, rpc)
    const consultas = crearConsultasReportes(cliente)
    consultas.apuntarEntrada()
    consultas.apuntarEntrada()
    await new Promise((r) => setTimeout(r, 0))
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith("registrar_entrada")
  })
})
