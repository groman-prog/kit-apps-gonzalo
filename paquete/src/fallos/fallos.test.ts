import { describe, expect, it, vi } from "vitest"

import {
  LARGO_MENSAJE,
  crearApuntador,
  debeIgnorarse,
  esFalloDeServidor,
  mensajeDeFallo,
  sinHacerEsperar,
  crearApuntadorServidor,
  crearCapturaFallos,
} from "./index"

describe("fallos: el mensaje (GRL-828)", () => {
  it("de un Error, el tipo y el mensaje, sin la pila", () => {
    const error = new TypeError("x is undefined")
    expect(mensajeDeFallo(error)).toBe("TypeError: x is undefined")
    expect(mensajeDeFallo(new Error("uno\n    at algo (archivo.ts:1:1)"))).toBe("Error: uno")
  })

  it("de una respuesta, de un texto, de un objeto con message y de lo demás", () => {
    expect(mensajeDeFallo(new Response(null, { status: 503 }))).toBe("Respuesta 503")
    expect(mensajeDeFallo("se ha roto")).toBe("se ha roto")
    expect(mensajeDeFallo({ message: "permission denied", code: "42501" })).toBe(
      "permission denied",
    )
    expect(mensajeDeFallo(undefined)).toBe("Error sin mensaje")
    expect(mensajeDeFallo({ otra: 1 })).toBe("Error sin mensaje")
  })

  it("corta los mensajes muy largos", () => {
    expect(mensajeDeFallo("a".repeat(5000))).toHaveLength(LARGO_MENSAJE)
  })

  it("ignora el ruido del navegador", () => {
    expect(debeIgnorarse("Script error.")).toBe(true)
    expect(debeIgnorarse("ResizeObserver loop completed with undelivered notifications.")).toBe(
      true,
    )
    expect(debeIgnorarse("AbortError: The user aborted a request.")).toBe(true)
    expect(debeIgnorarse("TypeError: x is undefined")).toBe(false)
  })
})

describe("fallos: mandar cada uno una vez (GRL-828)", () => {
  it("el mismo fallo en la misma pantalla se manda una sola vez", () => {
    const enviar = vi.fn(async () => undefined)
    const a = crearApuntador(enviar)
    expect(a.apuntar(new Error("uno"), "/reservas")).toBe(true)
    expect(a.apuntar(new Error("uno"), "/reservas")).toBe(false)
    expect(a.apuntar(new Error("uno"), "/facturas")).toBe(true)
    expect(enviar).toHaveBeenCalledTimes(2)
    expect(enviar).toHaveBeenCalledWith("Error: uno", "/reservas")
  })

  it("no pasa del tope por carga y no manda el ruido", () => {
    const enviar = vi.fn(async () => undefined)
    const a = crearApuntador(enviar, 2)
    a.apuntar("Script error.", "/")
    a.apuntar("uno", "/")
    a.apuntar("dos", "/")
    expect(a.apuntar("tres", "/")).toBe(false)
    expect(enviar).toHaveBeenCalledTimes(2)
  })

  it("si mandarlo falla, no rompe nada", () => {
    const a = crearApuntador(() => Promise.reject(new Error("sin red")))
    expect(a.apuntar("uno", "/")).toBe(true)
    const b = crearApuntador(() => {
      throw new Error("sin red")
    })
    expect(b.apuntar("uno", "/")).toBe(true)
  })
})

describe("fallos: en el servidor (GRL-828)", () => {
  it("apunta las respuestas de 500 en adelante, salvo las de funciones de servidor", () => {
    expect(esFalloDeServidor(500, new Headers())).toBe(true)
    expect(esFalloDeServidor(503, new Headers({ "content-type": "text/html" }))).toBe(true)
    expect(esFalloDeServidor(500, new Headers({ "x-tss-serialized": "true" }))).toBe(false)
    expect(esFalloDeServidor(404, new Headers())).toBe(false)
    expect(esFalloDeServidor(200, new Headers())).toBe(false)
  })

  it("deja terminar la tarea con waitUntil y nunca lanza", async () => {
    const waitUntil = vi.fn()
    sinHacerEsperar({ waitUntil }, Promise.resolve())
    expect(waitUntil).toHaveBeenCalledTimes(1)
    expect(() => sinHacerEsperar(undefined, Promise.reject(new Error("x")))).not.toThrow()
    expect(() =>
      sinHacerEsperar(
        {
          waitUntil: () => {
            throw new Error("x")
          },
        },
        Promise.resolve(),
      ),
    ).not.toThrow()
  })
})

describe("fallos: con el cliente de la app (GRL-929)", () => {
  function clienteDePrueba(conSesion: boolean) {
    const llamadas: Array<[string, Record<string, unknown>]> = []
    return {
      llamadas,
      cliente: {
        auth: { getSession: async () => ({ data: { session: conSesion ? {} : null } }) },
        rpc: async (funcion: string, argumentos: Record<string, unknown>) => {
          llamadas.push([funcion, argumentos])
          return { error: null }
        },
      },
    }
  }

  function ventanaDePrueba() {
    const oyentes: Record<string, (e: unknown) => void> = {}
    return {
      oyentes,
      w: {
        location: { pathname: "/obras", origin: "https://app.invalid" },
        addEventListener: (tipo: string, f: (e: unknown) => void) => {
          oyentes[tipo] = f
        },
      },
    }
  }

  it("en la pantalla, con sesión, llama a apuntar_fallo con el mensaje y la ruta", async () => {
    const { cliente, llamadas } = clienteDePrueba(true)
    const { w, oyentes } = ventanaDePrueba()
    const captura = crearCapturaFallos(cliente, () => w as never)
    captura.instalarCapturaFallos()
    captura.instalarCapturaFallos()
    oyentes["unhandledrejection"]!({ reason: new Error("sin red") })
    oyentes["error"]!({ filename: "chrome-extension://x/y.js", error: new Error("de fuera") })
    await new Promise((r) => setTimeout(r, 0))
    expect(llamadas).toEqual([["apuntar_fallo", { _origen: "pantalla", _mensaje: "Error: sin red", _ruta: "/obras" }]])
  })

  it("en la pantalla, sin sesión, no manda nada; sin ventana, no hace nada", async () => {
    const { cliente, llamadas } = clienteDePrueba(false)
    const { w } = ventanaDePrueba()
    crearCapturaFallos(cliente, () => w as never).apuntarFalloPantalla(new Error("x"))
    crearCapturaFallos(cliente, () => undefined).apuntarFalloPantalla(new Error("y"))
    await new Promise((r) => setTimeout(r, 0))
    expect(llamadas).toEqual([])
  })

  it("en el servidor, apunta con la ruta y nunca lanza", async () => {
    const { cliente, llamadas } = clienteDePrueba(true)
    await crearApuntadorServidor(cliente)(new Request("https://app.invalid/api/x?y=1"), new TypeError("roto"))
    expect(llamadas).toEqual([["apuntar_fallo", { _origen: "servidor", _mensaje: "TypeError: roto", _ruta: "/api/x" }]])
    const roto = { rpc: () => Promise.reject(new Error("sin red")) }
    await expect(crearApuntadorServidor(roto)(new Request("https://app.invalid/"), "x")).resolves.toBeUndefined()
  })
})
