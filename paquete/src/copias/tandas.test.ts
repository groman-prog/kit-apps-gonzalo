// Copia por tandas y reintentos con espera creciente (GRL-832, Gonzalo, 10 dic 2026). Datos ficticios.
import { describe, expect, it } from "vitest"
import { ejecutarTanda, leerLlavePublica, type Dependencias, type ResultadoTanda } from "./index.js"
import {
  copiaDelDiaCompleta,
  decidirIntento,
  esperaTrasFallos,
  ESTADO_INICIAL,
  MAX_FALLOS_SEGUIDOS,
  trasFallo,
  type EstadoReintentos,
} from "./reintentos.js"
import { autenticarConToken, manejarCopiaDiaria } from "./ruta.js"
import { progresoEnMemoria } from "./progreso-memoria.js"

async function llave() {
  const par = await crypto.subtle.generateKey(
    { name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["encrypt", "decrypt"],
  )
  const p = await crypto.subtle.exportKey("jwk", par.publicKey)
  return leerLlavePublica(JSON.stringify({ kty: "RSA", n: p.n, e: p.e }))
}

/** Reloj que avanza 1 segundo cada vez que se mira: así una tanda «dura» lo que trabaja. */
function relojQueAvanza(inicio: string) {
  let t = new Date(inicio).getTime()
  return () => new Date((t += 1000))
}

describe("copia por tandas", () => {
  it("con poco tiempo se corta, apunta lo hecho y la siguiente tanda sigue sin repetir tablas", async () => {
    const llavePublica = await llave()
    const progreso = progresoEnMemoria()
    const subidas: string[] = []
    const registro: unknown[] = []
    const tablas = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`t${i}`, [{ id: i }]]))
    const dep = (): Dependencias => ({
      app: "prueba",
      progreso,
      fuente: {
        tablas: async () => Object.keys(tablas),
        async *filas(t) {
          yield tablas[t] ?? []
        },
        archivos: async () => [],
        descargar: async () => new Uint8Array(),
      },
      registro: {
        archivosCopiados: async () => [],
        anotarArchivo: async () => {},
        anotarCopia: async (r) => void registro.push(r),
      },
      almacen: { subir: async (c) => void subidas.push(c) },
      llavePublica,
      ahora: relojQueAvanza("2026-12-10T01:30:00Z"),
      valoresSecretos: [],
      plazoMs: 2500,
    })
    const resultados: ResultadoTanda[] = []
    for (let i = 0; i < 10; i++) {
      const r = await ejecutarTanda(dep())
      resultados.push(r)
      if (r.completa) break
    }
    expect(resultados[0]!.completa).toBe(false)
    expect(resultados.at(-1)!.completa).toBe(true)
    // Cada tabla se sube una sola vez en todo el día, y el manifiesto una vez, al final.
    const datos = subidas.filter((s) => s.includes("/datos/"))
    expect(datos).toHaveLength(6)
    expect(new Set(datos).size).toBe(6)
    expect(subidas.filter((s) => s.endsWith("manifiesto.json.enc"))).toEqual([
      "diarias/prueba/2026-12-10/manifiesto.json.enc",
    ])
    expect(registro).toHaveLength(1)
    const fin = resultados.at(-1)!
    if (fin.completa) expect(fin.resumen).toMatchObject({ tablas: 6, filas: 6, objetos_subidos: 7 })
  })

  it("al día siguiente empieza de cero (el progreso es por día)", async () => {
    const progreso = progresoEnMemoria()
    await progreso.anotarTabla("2026-12-09", {
      tabla: "t0",
      filas: 1,
      objeto: "x",
      sha256: "y",
      omitidas: [],
      objetos: 1,
    })
    expect(await progreso.tablasHechas("2026-12-10")).toEqual([])
  })
})

describe("reintentos con espera creciente", () => {
  it("la espera se dobla: 5, 10, 20 y 40 minutos", () => {
    expect([1, 2, 3, 4].map((n) => esperaTrasFallos(n))).toEqual([5, 10, 20, 40])
    expect(esperaTrasFallos(0)).toBe(0)
  })

  it("tras un fallo espera; pasado el tiempo vuelve a intentar; tras cuatro fallos seguidos no insiste más esa noche", () => {
    let e: EstadoReintentos = ESTADO_INICIAL
    let ahora = new Date("2026-12-10T01:30:00Z")
    const pasar = (min: number) => (ahora = new Date(ahora.getTime() + min * 60_000))
    expect(decidirIntento(e, ahora)).toEqual({ intentar: true })
    for (const espera of [5, 10, 20]) {
      e = trasFallo(e, ahora, "fallo de prueba")
      pasar(espera - 1)
      expect(decidirIntento(e, ahora)).toMatchObject({ intentar: false, motivo: "esperando" })
      pasar(1)
      expect(decidirIntento(e, ahora)).toEqual({ intentar: true })
    }
    e = trasFallo(e, ahora, "fallo de prueba")
    expect(e.fallos).toBe(MAX_FALLOS_SEGUIDOS)
    pasar(600)
    expect(decidirIntento(e, ahora)).toEqual({ intentar: false, motivo: "agotado" })
  })

  it("el motivo guardado se recorta", () => {
    expect(trasFallo(ESTADO_INICIAL, new Date(), "x".repeat(1000)).ultimo_error).toHaveLength(300)
  })

  it("la copia del día está completa sin archivos pendientes; los fallidos no hacen repetir", () => {
    expect(copiaDelDiaCompleta(null)).toBe(false)
    expect(copiaDelDiaCompleta({ archivos_pendientes: 0 })).toBe(true)
    expect(copiaDelDiaCompleta({ archivos_pendientes: 2 })).toBe(false)
  })
})

describe("ruta de la copia nocturna", () => {
  const post = () => new Request("https://x/api/public/copia-diaria", { method: "POST" })
  const base = {
    autenticar: async () => null,
    yaHecha: async () => false,
    tanda: async (): Promise<ResultadoTanda> => ({
      completa: false,
      fecha: "2026-12-10",
      tablas_hechas: 3,
      tablas_quedan: 2,
      archivos_nuevos: 0,
    }),
  }

  it("sin el secreto no mira nada; con GET, 405", async () => {
    let mirada = false
    const r = await manejarCopiaDiaria(post(), {
      ...base,
      autenticar: async () => new Response("No", { status: 401 }),
      yaHecha: async () => ((mirada = true), false),
    })
    expect(r.status).toBe(401)
    expect(mirada).toBe(false)
    expect((await manejarCopiaDiaria(new Request("https://x"), base)).status).toBe(405)
  })

  it("si la copia de hoy ya está hecha, no hace nada", async () => {
    let tanda = false
    const r = await manejarCopiaDiaria(post(), {
      ...base,
      yaHecha: async () => true,
      tanda: async () => ((tanda = true), base.tanda()),
    })
    expect(await r.json()).toEqual({ ok: true, ya_hecha: true })
    expect(tanda).toBe(false)
  })

  it("una tanda a medias responde ok y «sigue»", async () => {
    const r = await manejarCopiaDiaria(post(), base)
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ ok: true, sigue: true, tablas_quedan: 2 })
  })

  it("un fallo se apunta con su espera y la llamada siguiente, antes de tiempo, no intenta", async () => {
    let estado: EstadoReintentos = ESTADO_INICIAL
    const ahora = new Date("2026-12-10T01:30:00Z")
    const d = {
      ...base,
      ahora: () => ahora,
      leerReintentos: async () => estado,
      guardarReintentos: async (e: EstadoReintentos) => void (estado = e),
      tanda: async (): Promise<ResultadoTanda> => {
        throw new Error("Scaleway rechazó la subida: HTTP 503")
      },
    }
    const r1 = await manejarCopiaDiaria(post(), d)
    expect(r1.status).toBe(500)
    expect(estado).toMatchObject({ fallos: 1, siguiente_en: "2026-12-10T01:35:00.000Z" })
    const r2 = await manejarCopiaDiaria(post(), d)
    expect(await r2.json()).toMatchObject({ ok: true, intentar: false, motivo: "esperando" })
  })

  it("una tanda buena tras un fallo pone la cuenta a cero", async () => {
    let estado: EstadoReintentos = { fallos: 2, siguiente_en: "2026-12-10T01:00:00.000Z", ultimo_error: "x" }
    await manejarCopiaDiaria(post(), {
      ...base,
      ahora: () => new Date("2026-12-10T01:30:00Z"),
      leerReintentos: async () => estado,
      guardarReintentos: async (e) => void (estado = e),
    })
    expect(estado).toEqual(ESTADO_INICIAL)
  })
})

describe("clave de la tarea propia (autenticarConToken)", () => {
  const llamada = (cab?: string) =>
    new Request("https://app.invalid/api/public/copia-diaria", {
      method: "POST",
      headers: cab ? { authorization: cab } : {},
    })
  const validar = async (t: string) => t === "clave-buena-inventada-de-mas-de-32-caracteres"

  it("deja pasar la clave buena", async () => {
    expect(
      await autenticarConToken(llamada("Bearer clave-buena-inventada-de-mas-de-32-caracteres"), validar),
    ).toBeNull()
  })

  it("rechaza con 401 sin clave o con una mala", async () => {
    expect((await autenticarConToken(llamada(), validar))?.status).toBe(401)
    expect((await autenticarConToken(llamada("Bearer otra"), validar))?.status).toBe(401)
  })

  it("si la base falla o la clave no vale, prueba el respaldo", async () => {
    const roto = async () => {
      throw new Error("sin base")
    }
    const respaldoOk = async () => null
    const respaldoNo = async () => new Response("no", { status: 401 })
    expect(await autenticarConToken(llamada("Bearer x"), roto, respaldoOk)).toBeNull()
    expect((await autenticarConToken(llamada("Bearer x"), validar, respaldoNo))?.status).toBe(401)
  })
})
