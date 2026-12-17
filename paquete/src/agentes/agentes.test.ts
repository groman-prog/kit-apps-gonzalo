import { describe, expect, it, vi } from "vitest"

import {
  CABECERA_INSTRUCCIONES,
  columnasDeMedida,
  compararPropuesta,
  componerSistema,
  configEfectiva,
  costeMicros,
  crearAgentes,
  definirAgente,
  ErrorPasarela,
  leerConfig,
  llamarPasarela,
  modeloAdmiteHerramientas,
  parteArchivo,
  parteTexto,
  puedeEjecutar,
  type ClienteAgentes,
  type Herramienta,
} from "./index"

const herramienta: Herramienta = {
  type: "function",
  function: { name: "proponer", description: "Propone", parameters: { type: "object" } },
}

const porDefecto = { modelo: "openai/gpt-5.6-luna", autonomia: "propone" as const, tiempoMs: 60_000 }

function fila(cambios: Record<string, unknown> = {}) {
  return {
    clave: "prueba-clasificar",
    activo: true,
    modelo: "google/gemini-3.8-flash",
    instrucciones: "",
    version: 3,
    autonomia: "propone",
    tope_gasto_dia_micros: null,
    tope_tiempo_ms: null,
    precio_entrada_micros_millon: "1000000",
    precio_salida_micros_millon: 4_000_000,
    ...cambios,
  }
}

describe("leerConfig y configEfectiva", () => {
  it("lee la fila, con bigint como texto", () => {
    const c = leerConfig(fila())
    expect(c?.version).toBe(3)
    expect(c?.precio).toEqual({ entradaMicrosMillon: 1_000_000, salidaMicrosMillon: 4_000_000 })
  })
  it("una fila sin clave o sin interruptor no vale", () => {
    expect(leerConfig({ activo: true })).toBeNull()
    expect(leerConfig({ clave: "x" })).toBeNull()
    expect(leerConfig(null)).toBeNull()
  })
  it("sin fila, encendido y como hoy", () => {
    expect(configEfectiva(null, porDefecto, ["propone"])).toMatchObject({
      activo: true,
      modelo: "openai/gpt-5.6-luna",
      instrucciones: "",
      version: 0,
      autonomia: "propone",
      tiempoMs: 60_000,
    })
  })
  it("una autonomía que el código no soporta no se usa", () => {
    const c = configEfectiva(leerConfig(fila({ autonomia: "actua" })), porDefecto, ["propone"])
    expect(c.autonomia).toBe("propone")
  })
  it("el tope de tiempo se queda entre 1 s y 5 min", () => {
    expect(configEfectiva(leerConfig(fila({ tope_tiempo_ms: 900_000 })), porDefecto, ["propone"]).tiempoMs).toBe(
      300_000,
    )
  })
})

describe("puedeEjecutar", () => {
  it("apagado o en el tope: no", () => {
    expect(puedeEjecutar({ activo: false, topeGastoDiaMicros: null }, 0)).toEqual({ ok: false, motivo: "apagado" })
    expect(puedeEjecutar({ activo: true, topeGastoDiaMicros: 100 }, 100)).toEqual({ ok: false, motivo: "tope_gasto" })
    expect(puedeEjecutar({ activo: true, topeGastoDiaMicros: 0 }, 0)).toEqual({ ok: false, motivo: "tope_gasto" })
  })
  it("sin tope o por debajo: sí", () => {
    expect(puedeEjecutar({ activo: true, topeGastoDiaMicros: null }, 10 ** 9)).toEqual({ ok: true })
    expect(puedeEjecutar({ activo: true, topeGastoDiaMicros: 100 }, 99)).toEqual({ ok: true })
  })
})

describe("componerSistema y costeMicros", () => {
  it("sin instrucciones, el texto es exactamente el del agente", () => {
    expect(componerSistema({ base: "Base.", instrucciones: "  \n" })).toBe("Base.")
  })
  it("las instrucciones van debajo, con su cabecera", () => {
    expect(componerSistema({ base: "Base.", instrucciones: " Ojo. " })).toBe(`Base.\n\n${CABECERA_INSTRUCCIONES}\nOjo.`)
  })
  it("coste en micros, redondeado hacia arriba; sin precio o sin uso, null", () => {
    const precio = { entradaMicrosMillon: 1_000_000, salidaMicrosMillon: 4_000_000 }
    expect(costeMicros({ entrada: 1000, salida: 500 }, precio)).toBe(3000)
    expect(costeMicros({ entrada: 1, salida: 0 }, precio)).toBe(1)
    expect(costeMicros({ entrada: 1000, salida: null }, precio)).toBeNull()
    expect(costeMicros({ entrada: 1000, salida: 500 }, null)).toBeNull()
  })
})

function respuestaIA(argumentos: unknown, estado = 200) {
  return new Response(
    JSON.stringify({
      model: "modelo/devuelto",
      choices: [{ message: { tool_calls: [{ function: { name: "proponer", arguments: JSON.stringify(argumentos) } }] } }],
      usage: { prompt_tokens: 1000, completion_tokens: 500 },
    }),
    { status: estado },
  )
}

describe("llamarPasarela", () => {
  const base = { modelo: "m", sistema: "s", mensaje: "u", herramienta, tiempoMs: 1000 }
  it("sin clave no llama", async () => {
    const buscar = vi.fn()
    await expect(llamarPasarela({ ...base, clave: undefined, buscar })).rejects.toMatchObject({ motivo: "sin_clave" })
    expect(buscar).not.toHaveBeenCalled()
  })
  it("lee los argumentos de la herramienta y el uso", async () => {
    const buscar = vi.fn(async () => respuestaIA({ a: 1 }))
    const r = await llamarPasarela({ ...base, clave: "k", buscar })
    expect(r).toEqual({ datos: { a: 1 }, modelo: "modelo/devuelto", uso: { entrada: 1000, salida: 500 } })
    const cuerpo = JSON.parse(String((buscar.mock.calls[0] as unknown as [string, RequestInit])[1].body))
    expect(cuerpo.tool_choice).toEqual({ type: "function", function: { name: "proponer" } })
  })
  it("manda un PDF como «file» y una imagen como «image_url» (GRL-1021)", async () => {
    const buscar = vi.fn(async () => respuestaIA({ a: 1 }))
    const mensaje = [
      parteTexto("Lee esto."),
      parteArchivo({ nombre: "f.pdf", mime: "application/pdf", base64: "QUJD" }),
      parteArchivo({ nombre: "f.jpg", mime: "image/jpeg", base64: "REVG" }),
    ]
    await llamarPasarela({ ...base, mensaje, clave: "k", buscar })
    const cuerpo = JSON.parse(String((buscar.mock.calls[0] as unknown as [string, RequestInit])[1].body))
    expect(cuerpo.messages[1].content).toEqual([
      { type: "text", text: "Lee esto." },
      { type: "file", file: { filename: "f.pdf", file_data: "data:application/pdf;base64,QUJD" } },
      { type: "image_url", image_url: { url: "data:image/jpeg;base64,REVG" } },
    ])
  })
  it("un tipo de archivo que no se puede mandar lanza un error", () => {
    expect(() => parteArchivo({ nombre: "f.xlsx", mime: "application/vnd.ms-excel", base64: "" })).toThrow(
      /no se puede mandar/,
    )
  })
  it("429, 402 y formato con su mensaje", async () => {
    await expect(
      llamarPasarela({ ...base, clave: "k", buscar: async () => new Response("", { status: 429 }) }),
    ).rejects.toMatchObject({ motivo: "saturada" })
    await expect(
      llamarPasarela({ ...base, clave: "k", buscar: async () => new Response("", { status: 402 }) }),
    ).rejects.toMatchObject({ motivo: "sin_saldo" })
    await expect(
      llamarPasarela({ ...base, clave: "k", buscar: async () => new Response("no es json") }),
    ).rejects.toBeInstanceOf(ErrorPasarela)
  })
})

/** Cliente de mentira: guarda lo que se inserta y contesta lo que se le diga. */
function cliente(p: { config?: unknown; gasto?: number; errorInsert?: string } = {}) {
  const insertados: { tabla: string; fila: Record<string, unknown> }[] = []
  const rpc = vi.fn(async () => ({ data: p.gasto ?? 0, error: null }))
  const admin: ClienteAgentes = {
    from: (tabla) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: p.config ?? null, error: null }) }) }),
      insert: (f) => ({
        select: () => ({
          single: async () => {
            if (p.errorInsert) return { data: null, error: { message: p.errorInsert } }
            insertados.push({ tabla, fila: f })
            return { data: { id: `id-${insertados.length}` }, error: null }
          },
        }),
      }),
    }),
    rpc,
  }
  return { admin, insertados, rpc }
}

const agente = definirAgente<{ texto: string; secreto: string }, { eleccion: string }>({
  clave: "prueba-clasificar",
  tipo: "clasificar",
  nombre: "Prueba",
  queHace: "Clasifica",
  base: "Eres un clasificador.",
  herramienta,
  mensaje: (e) => e.texto,
  validar: (datos) => {
    const d = datos as { eleccion?: unknown }
    if (typeof d.eleccion !== "string") throw new Error("Falta la elección.")
    return { eleccion: d.eleccion }
  },
  rastro: { entrada: (e) => ({ texto: e.texto }) },
  exito: { queEsUnAcierto: "La persona confirma la elección sin cambiarla.", campos: ["eleccion"] },
  autonomias: ["propone"],
  porDefecto,
})

describe("crearAgentes", () => {
  it("apagado: no llama al modelo y deja la ejecución parada", async () => {
    const { admin, insertados } = cliente({ config: fila({ activo: false }) })
    const buscar = vi.fn()
    const r = await crearAgentes({ admin, clavePasarela: () => "k", buscar }).ejecutar(agente, {
      texto: "t",
      secreto: "x",
    })
    expect(r).toMatchObject({ estado: "parada", motivo: "apagado", ejecucionId: "id-1" })
    expect(buscar).not.toHaveBeenCalled()
    expect(insertados[0]?.fila).toMatchObject({ estado: "parada", agente: "prueba-clasificar", origen: "tarea" })
  })
  it("con un modelo que no admite herramientas (GPT-6): no llama al modelo y lo dice (GRL-1097)", async () => {
    const { admin, insertados } = cliente({ config: fila({ modelo: "openai/gpt-6-luna" }) })
    const buscar = vi.fn()
    const r = await crearAgentes({ admin, clavePasarela: () => "k", buscar }).ejecutar(agente, { texto: "t", secreto: "x" })
    expect(r).toMatchObject({ estado: "parada", motivo: "modelo" })
    expect(buscar).not.toHaveBeenCalled()
    expect(String(insertados[0]?.fila["error"])).toContain("openai/gpt-6-luna no sirve para los agentes")
  })
  it("en el tope de gasto: no llama al modelo", async () => {
    const { admin, rpc } = cliente({ config: fila({ tope_gasto_dia_micros: 5000 }), gasto: 5000 })
    const buscar = vi.fn()
    const r = await crearAgentes({ admin, clavePasarela: () => "k", buscar }).ejecutar(agente, {
      texto: "t",
      secreto: "x",
    })
    expect(r).toMatchObject({ estado: "parada", motivo: "tope_gasto" })
    expect(rpc).toHaveBeenCalledWith("agente_gasto_hoy", { _clave: "prueba-clasificar" })
    expect(buscar).not.toHaveBeenCalled()
  })
  it("bien: valida, apunta coste y versión, y quita del rastro lo que la app no quiere guardar", async () => {
    const { admin, insertados, rpc } = cliente({ config: fila({ instrucciones: "Ojo." }) })
    const buscar = vi.fn(async () => respuestaIA({ eleccion: "A" }))
    let t = 0
    const r = await crearAgentes({ admin, clavePasarela: () => "k", buscar, ahora: () => (t += 250) }).ejecutar(
      agente,
      { texto: "t", secreto: "x" },
      { usuarioId: "u-1" },
    )
    expect(r).toEqual({ estado: "ok", salida: { eleccion: "A" }, autonomia: "propone", modelo: "modelo/devuelto", ejecucionId: "id-1" })
    expect(rpc).not.toHaveBeenCalled()
    const cuerpo = JSON.parse(String((buscar.mock.calls[0] as unknown as [string, RequestInit])[1].body))
    expect(cuerpo.model).toBe("google/gemini-3.8-flash")
    expect(cuerpo.messages[0].content).toBe(`Eres un clasificador.\n\n${CABECERA_INSTRUCCIONES}\nOjo.`)
    expect(insertados[0]?.fila).toEqual({
      agente: "prueba-clasificar",
      tipo: "clasificar",
      modelo: "modelo/devuelto",
      version: 3,
      origen: "persona",
      entrada: { texto: "t" },
      creado_por: "u-1",
      tokens_entrada: 1000,
      tokens_salida: 500,
      coste_micros: 3000,
      duracion_ms: 250,
      estado: "ok",
      salida: { eleccion: "A" },
      error: null,
    })
  })
  it("sin configuración: el texto de sistema es el de hoy y el modelo el de la app", async () => {
    const { admin } = cliente()
    const buscar = vi.fn(async () => respuestaIA({ eleccion: "A" }))
    await crearAgentes({ admin, clavePasarela: () => "k", buscar }).ejecutar(agente, { texto: "t", secreto: "x" })
    const cuerpo = JSON.parse(String((buscar.mock.calls[0] as unknown as [string, RequestInit])[1].body))
    expect(cuerpo.model).toBe("openai/gpt-5.6-luna")
    expect(cuerpo.messages[0].content).toBe("Eres un clasificador.")
  })
  it("respuesta que no pasa la comprobación: no_valida con su mensaje", async () => {
    const { admin, insertados } = cliente()
    const buscar = vi.fn(async () => respuestaIA({ otra: 1 }))
    const r = await crearAgentes({ admin, clavePasarela: () => "k", buscar }).ejecutar(agente, { texto: "t", secreto: "x" })
    expect(r).toMatchObject({ estado: "no_valida", mensaje: "Falta la elección." })
    expect(insertados[0]?.fila).toMatchObject({ estado: "no_valida", salida: null, coste_micros: null })
  })
  it("error de la pasarela: fallo con su mensaje", async () => {
    const { admin, insertados } = cliente()
    const r = await crearAgentes({
      admin,
      clavePasarela: () => "k",
      buscar: async () => new Response("", { status: 402 }),
    }).ejecutar(agente, { texto: "t", secreto: "x" })
    expect(r).toMatchObject({ estado: "fallo", mensaje: "Se han acabado los créditos de IA del espacio de Lovable." })
    expect(insertados[0]?.fila).toMatchObject({ estado: "fallo" })
  })
  it("si no queda rastro, el trabajo sigue sin id", async () => {
    const { admin } = cliente({ errorInsert: "no existe la tabla" })
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {})
    const r = await crearAgentes({
      admin,
      clavePasarela: () => "k",
      buscar: async () => respuestaIA({ eleccion: "B" }),
    }).ejecutar(agente, { texto: "t", secreto: "x" })
    expect(r).toMatchObject({ estado: "ok", ejecucionId: null })
    aviso.mockRestore()
  })
  it("registrarDecision apunta quién y lanza si no queda", async () => {
    const bien = cliente()
    await crearAgentes({ admin: bien.admin, clavePasarela: () => "k" }).registrarDecision(
      "e-1",
      { aceptadas: 2 },
      { tipo: "persona", usuarioId: "u-1" },
    )
    expect(bien.insertados[0]).toEqual({
      tabla: "agente_decision",
      fila: { ejecucion_id: "e-1", decision: { aceptadas: 2 }, quien: "persona", creado_por: "u-1" },
    })
    const medida = cliente()
    await crearAgentes({ admin: medida.admin, clavePasarela: () => "k" }).registrarDecision(
      "e-2",
      { filas: 10 },
      { tipo: "persona", usuarioId: "u-1" },
      { resultado: "corregida", aciertos: 8, total: 10, camposCorregidos: ["eleccion", "eleccion"], comentario: "  Ojo.  " },
    )
    expect(medida.insertados[0]?.fila).toEqual({
      ejecucion_id: "e-2",
      decision: { filas: 10 },
      quien: "persona",
      creado_por: "u-1",
      resultado: "corregida",
      etapa: "revision",
      aciertos: 8,
      total: 10,
      campos_corregidos: ["eleccion"],
      comentario: "Ojo.",
      valor_final: null,
    })
    const mal = cliente({ errorInsert: "permiso" })
    await expect(
      crearAgentes({ admin: mal.admin, clavePasarela: () => "k" }).registrarDecision("e-1", {}, { tipo: "agente" }),
    ).rejects.toThrow("No ha quedado el rastro")
  })
})

describe("definirAgente", () => {
  it("rechaza claves raras y autonomías por defecto que no soporta", () => {
    expect(() => definirAgente({ ...agente, clave: "Con Espacios" })).toThrow()
    expect(() => definirAgente({ ...agente, autonomias: ["actua"] })).toThrow()
  })
  it("acepta los tipos de TIPOS, también el revisor de lectura, y rechaza los demás", () => {
    expect(definirAgente({ ...agente, tipo: "revisar_lectura" }).tipo).toBe("revisar_lectura")
    expect(() => definirAgente({ ...agente, tipo: "inventado" as never })).toThrow("Tipo de agente desconocido")
  })
  it("exige qué es un acierto y campos corregibles sin repetir", () => {
    expect(() => definirAgente({ ...agente, exito: { queEsUnAcierto: " ", campos: [] } })).toThrow("Éxito")
    expect(() => definirAgente({ ...agente, exito: { queEsUnAcierto: "Bien.", campos: ["a", "a"] } })).toThrow()
    expect(() => definirAgente({ ...agente, exito: undefined as never })).toThrow("falta qué es un acierto")
  })
})

describe("medir el éxito", () => {
  it("compararPropuesta: tal cual, con cambios o sin usar", () => {
    const propuesto = { cliente: "C-1", kilos: 100, lineas: [{ p: 1 }] }
    expect(compararPropuesta(propuesto, { ...propuesto, lineas: [{ p: 1 }] }, ["cliente", "kilos", "lineas"])).toEqual({
      resultado: "acierto",
      camposCorregidos: [],
      valorFinal: null,
    })
    expect(compararPropuesta(propuesto, { ...propuesto, kilos: 90 }, ["cliente", "kilos"])).toEqual({
      resultado: "corregida",
      camposCorregidos: ["kilos"],
      valorFinal: { kilos: 90 },
    })
    expect(compararPropuesta(propuesto, { cliente: "C-1" }, ["kilos"])).toEqual({
      resultado: "corregida",
      camposCorregidos: ["kilos"],
      valorFinal: { kilos: null },
    })
    expect(compararPropuesta(propuesto, null, ["kilos"])).toEqual({
      resultado: "rechazada",
      camposCorregidos: [],
      valorFinal: null,
    })
  })
  it("columnasDeMedida: comprueba y limpia", () => {
    expect(columnasDeMedida({ resultado: "acierto" })).toEqual({
      resultado: "acierto",
      etapa: "revision",
      aciertos: null,
      total: null,
      campos_corregidos: null,
      comentario: null,
      valor_final: null,
    })
    expect(columnasDeMedida({ resultado: "acierto", etapa: "despues", comentario: "   " })).toMatchObject({
      etapa: "despues",
      comentario: null,
    })
    expect(() => columnasDeMedida({ resultado: "regular" as never })).toThrow("no es válido")
    expect(() => columnasDeMedida({ resultado: "corregida", aciertos: 11, total: 10 })).toThrow("no cuadran")
    expect(() => columnasDeMedida({ resultado: "corregida", total: 0 })).toThrow("no cuadran")
    expect(() => columnasDeMedida({ resultado: "acierto", comentario: "x".repeat(2001) })).toThrow("2000")
  })
  it("columnasDeMedida: el valor final de lo corregido (GRL-1089)", () => {
    expect(columnasDeMedida({ resultado: "corregida", valorFinal: { kilos: 90 } })).toMatchObject({
      valor_final: { kilos: 90 },
    })
    expect(columnasDeMedida({ resultado: "corregida", valorFinal: {} })).toMatchObject({ valor_final: null })
    expect(() => columnasDeMedida({ resultado: "corregida", valorFinal: [1] as never })).toThrow("lista de campos")
    expect(() => columnasDeMedida({ resultado: "corregida", valorFinal: { t: "x".repeat(15001) } })).toThrow(
      "demasiado largo",
    )
  })
})

describe("modelos que sirven para los agentes (GRL-1097)", () => {
  it.each([
    ["openai/gpt-5.6-luna", true],
    ["openai/gpt-5.5", true],
    ["openai/chat-latest", true],
    ["google/gemini-3.8-flash", true],
    [" Google/Gemini-4-Argon ", true],
    ["openai/gpt-6-luna", false],
    ["openai/gpt-6.2-sol", false],
    ["google/gemini-3-pro-image", false],
    ["openai/gpt-4o-mini-tts", false],
    ["anthropic/claude-haiku", false],
  ])("%s → %s", (modelo, sirve) => expect(modeloAdmiteHerramientas(modelo)).toBe(sirve))
})

describe("pasarela: motivo del error (GRL-1097)", () => {
  it("guarda el mensaje que da la pasarela", async () => {
    const buscar = vi.fn(async () =>
      new Response(JSON.stringify({ error: { message: "Function tools are not supported   for this model." } }), { status: 400 }),
    )
    await expect(
      llamarPasarela({ clave: "k", modelo: "m", sistema: "s", mensaje: "u", herramienta, tiempoMs: 1000, buscar: buscar as unknown as typeof fetch }),
    ).rejects.toThrow("La IA ha devuelto un error (400): Function tools are not supported for this model. Se puede seguir sin ella.")
  })
  it("sin cuerpo, el mensaje de siempre", async () => {
    const buscar = vi.fn(async () => new Response("", { status: 500 }))
    await expect(
      llamarPasarela({ clave: "k", modelo: "m", sistema: "s", mensaje: "u", herramienta, tiempoMs: 1000, buscar: buscar as unknown as typeof fetch }),
    ).rejects.toThrow("La IA ha devuelto un error (500). Se puede seguir sin ella.")
  })
})
