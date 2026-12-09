import { describe, expect, it } from "vitest"

import {
  ETIQUETA_ESTADO_REPORTE,
  aReportes,
  estaAbierto,
  hiloDeReporte,
  mensajeErrorReporte,
  navegadorRecortado,
  ordenarReportes,
  pantallaDeRuta,
  tieneNovedad,
  contarNovedades,
  textoNovedadesMenu,
  ultimaActividad,
  validarMensaje,
  validarTextoReporte,
  type Reporte,
} from "./index"

function reporte(parcial: Partial<Reporte> & { id: string }): Reporte {
  return {
    tipo: "fallo",
    texto: "No carga la pantalla",
    pantalla: "/conciliacion",
    estado: "nuevo",
    respuesta: null,
    respondidoEn: null,
    creado: "2026-11-20T10:00:00Z",
    mensajes: [],
    ...parcial,
  }
}

describe("Reportes: validación", () => {
  it("el texto es obligatorio y tiene un máximo", () => {
    expect(validarTextoReporte("   ")).toBe("Escribe qué ha pasado o qué mejorarías.")
    expect(validarTextoReporte("Falla el botón")).toBeNull()
    expect(validarTextoReporte("x".repeat(4001))).toMatch(/como mucho 4000 caracteres/)
    expect(validarMensaje("")).toBe("Escribe el mensaje.")
    expect(validarMensaje("Gracias")).toBeNull()
  })
})

describe("Reportes: lo que se guarda con el reporte", () => {
  it("de la pantalla, solo la ruta, sin parámetros", () => {
    expect(pantallaDeRuta("/conciliacion?mes=2026-10&sociedad=abc")).toBe("/conciliacion")
    expect(pantallaDeRuta("/reportes#arriba")).toBe("/reportes")
    expect(pantallaDeRuta("")).toBe("/")
  })

  it("el navegador, recortado a 500 caracteres o nada", () => {
    expect(navegadorRecortado("x".repeat(600))).toHaveLength(500)
    expect(navegadorRecortado("  ")).toBeNull()
    expect(navegadorRecortado(undefined)).toBeNull()
  })
})

describe("Reportes: estados", () => {
  it("cada estado tiene su nombre para la persona", () => {
    expect(ETIQUETA_ESTADO_REPORTE).toEqual({
      nuevo: "Recibido",
      en_curso: "En curso",
      resuelto: "Resuelto",
      denegado: "No se va a hacer",
      cerrado: "Cerrado",
    })
  })

  it("solo nuevo y en curso cuentan como abiertos", () => {
    expect(estaAbierto("nuevo")).toBe(true)
    expect(estaAbierto("en_curso")).toBe(true)
    expect(estaAbierto("resuelto")).toBe(false)
    expect(estaAbierto("denegado")).toBe(false)
    expect(estaAbierto("cerrado")).toBe(false)
  })
})

describe("Reportes: orden y última actividad", () => {
  it("la última actividad es lo más reciente entre alta, respuesta y mensajes", () => {
    const r = reporte({
      id: "a",
      respuesta: "Hecho",
      respondidoEn: "2026-11-22T10:00:00Z",
      mensajes: [{ id: "m", de: "autor", texto: "Gracias", creado: "2026-11-25T08:00:00Z" }],
    })
    expect(ultimaActividad(r)).toBe("2026-11-25T08:00:00Z")
    expect(ultimaActividad(reporte({ id: "b" }))).toBe("2026-11-20T10:00:00Z")
  })

  it("abiertos primero y, dentro, lo más movido arriba", () => {
    const viejoAbierto = reporte({ id: "viejo", creado: "2026-11-01T10:00:00Z" })
    const nuevoAbierto = reporte({ id: "nuevo", creado: "2026-11-25T10:00:00Z" })
    const resueltoReciente = reporte({
      id: "resuelto",
      estado: "resuelto",
      respuesta: "Ya está",
      respondidoEn: "2026-11-29T10:00:00Z",
    })
    expect(
      ordenarReportes([resueltoReciente, viejoAbierto, nuevoAbierto]).map((r) => r.id),
    ).toEqual(["nuevo", "viejo", "resuelto"])
  })
})

describe("Reportes: conversación", () => {
  it("el reporte va primero y luego respuesta y mensajes por fecha", () => {
    const r = reporte({
      id: "a",
      estado: "denegado",
      respuesta: "No entra en esta fase",
      respondidoEn: "2026-11-21T10:00:00Z",
      mensajes: [
        { id: "m2", de: "autor", texto: "Vale", creado: "2026-11-22T10:00:00Z" },
        { id: "m1", de: "admin", texto: "¿Qué pantalla?", creado: "2026-11-20T12:00:00Z" },
      ],
    })
    const hilo = hiloDeReporte(r)
    expect(hilo.map((e) => e.clase)).toEqual(["reporte", "mensaje", "respuesta", "mensaje"])
    expect(hilo[2]).toMatchObject({ frase: "Tu reporte no se va a hacer" })
  })

  it("hay novedad si lo último es nuestro: la respuesta o un mensaje de soporte", () => {
    expect(tieneNovedad(reporte({ id: "a" }))).toBe(false)
    expect(
      tieneNovedad(
        reporte({
          id: "b",
          estado: "resuelto",
          respuesta: "Hecho",
          respondidoEn: "2026-11-21T10:00:00Z",
        }),
      ),
    ).toBe(true)
    expect(
      tieneNovedad(
        reporte({
          id: "c",
          mensajes: [
            { id: "m", de: "admin", texto: "¿Te pasa siempre?", creado: "2026-11-21T10:00:00Z" },
          ],
        }),
      ),
    ).toBe(true)
    expect(
      tieneNovedad(
        reporte({
          id: "d",
          mensajes: [
            { id: "m1", de: "admin", texto: "¿Te pasa siempre?", creado: "2026-11-21T10:00:00Z" },
            { id: "m2", de: "autor", texto: "Sí", creado: "2026-11-21T11:00:00Z" },
          ],
        }),
      ),
    ).toBe(false)
  })
})

describe("Reportes: aviso de respuesta nueva", () => {
  const conRespuesta = reporte({
    id: "r1",
    estado: "resuelto",
    respuesta: "Hecho",
    respondidoEn: "2026-11-21T10:00:00Z",
  })
  const contestado = reporte({
    id: "r2",
    estado: "resuelto",
    respuesta: "Hecho",
    respondidoEn: "2026-11-21T10:00:00Z",
    mensajes: [{ id: "m", de: "autor", texto: "Gracias", creado: "2026-11-22T10:00:00Z" }],
  })

  it("cuenta solo los reportes con algo nuestro sin contestar", () => {
    expect(contarNovedades([])).toBe(0)
    expect(contarNovedades([reporte({ id: "s" }), contestado])).toBe(0)
    expect(contarNovedades([conRespuesta, contestado, reporte({ id: "s" })])).toBe(1)
  })

  it("el texto del menú para el lector de pantalla va en singular y plural", () => {
    expect(textoNovedadesMenu(0)).toBe("")
    expect(textoNovedadesMenu(1)).toBe("1 respuesta nueva")
    expect(textoNovedadesMenu(3)).toBe("3 respuestas nuevas")
  })
})

describe("Reportes: filas de la base", () => {
  it("junta cada reporte con su hilo y nunca inventa estados", () => {
    const reportes = aReportes(
      [
        {
          id: "r1",
          tipo: "mejora",
          texto: "Exportar a Excel",
          pantalla: null,
          estado: "raro",
          respuesta: null,
          respondido_en: null,
          creado: "2026-11-20T10:00:00Z",
        },
      ],
      [
        { id: "m2", reporte_id: "r1", de: "autor", texto: "B", creado: "2026-11-21T10:00:00Z" },
        { id: "m1", reporte_id: "r1", de: "admin", texto: "A", creado: "2026-11-20T11:00:00Z" },
        { id: "m3", reporte_id: "otro", de: "autor", texto: "C", creado: "2026-11-20T11:00:00Z" },
      ],
    )
    expect(reportes).toHaveLength(1)
    expect(reportes[0]).toMatchObject({ tipo: "mejora", estado: "nuevo" })
    expect(reportes[0]!.mensajes.map((m) => m.texto)).toEqual(["A", "B"])
  })
})

describe("Reportes: errores", () => {
  it("enseña los avisos propios de la base y oculta los técnicos", () => {
    expect(
      mensajeErrorReporte(
        { message: "Has enviado muchos reportes seguidos. Espera un rato y vuelve a probar." },
        "No se ha podido enviar.",
      ),
    ).toBe("Has enviado muchos reportes seguidos. Espera un rato y vuelve a probar.")
    expect(
      mensajeErrorReporte(
        { message: "permission denied for function crear_reporte" },
        "No se ha podido enviar.",
      ),
    ).toBe("No se ha podido enviar.")
    expect(mensajeErrorReporte(new Error("Failed to fetch"), "No se ha podido enviar.")).toBe(
      "No se ha podido enviar.",
    )
  })
})

describe("aviso de privacidad (GRL-931)", () => {
  it("dice la pantalla y, por defecto, los datos de otras personas", async () => {
    const { avisoPrivacidad } = await import("./index")
    expect(avisoPrivacidad("/maestros")).toBe(
      "Se guarda la pantalla en la que estás (/maestros) y el navegador. No pongas contraseñas ni datos de otras personas.",
    )
    expect(avisoPrivacidad("/", "datos de huéspedes")).toContain("ni datos de huéspedes.")
  })
})

describe("formatoMomento (GRL-931)", () => {
  it("hoy, ayer, este año y otro año", async () => {
    const { formatoMomento } = await import("./index")
    const ahora = new Date(2026, 11, 9, 21, 0)
    expect(formatoMomento(new Date(2026, 11, 9, 9, 40).toISOString(), ahora)).toBe("Hoy, 09:40")
    expect(formatoMomento(new Date(2026, 11, 8, 17, 12).toISOString(), ahora)).toBe("Ayer, 17:12")
    expect(formatoMomento(new Date(2026, 9, 21, 8, 0).toISOString(), ahora)).toBe("21 oct")
    expect(formatoMomento(new Date(2025, 9, 21, 8, 0).toISOString(), ahora)).toBe("21 oct 2025")
    expect(formatoMomento(null, ahora)).toBe("")
    expect(formatoMomento("no es fecha", ahora)).toBe("")
  })
})
