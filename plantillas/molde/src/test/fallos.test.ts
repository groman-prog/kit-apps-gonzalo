import { describe, expect, it, vi } from "vitest";

import {
  LARGO_MENSAJE,
  crearApuntador,
  debeIgnorarse,
  esFalloDeServidor,
  mensajeDeFallo,
  sinHacerEsperar,
} from "@/lib/fallos";

describe("fallos: el mensaje (GRL-828)", () => {
  it("de un Error, el tipo y el mensaje, sin la pila", () => {
    const error = new TypeError("x is undefined");
    expect(mensajeDeFallo(error)).toBe("TypeError: x is undefined");
    expect(mensajeDeFallo(new Error("uno\n    at algo (archivo.ts:1:1)"))).toBe("Error: uno");
  });

  it("de una respuesta, de un texto, de un objeto con message y de lo demás", () => {
    expect(mensajeDeFallo(new Response(null, { status: 503 }))).toBe("Respuesta 503");
    expect(mensajeDeFallo("se ha roto")).toBe("se ha roto");
    expect(mensajeDeFallo({ message: "permission denied", code: "42501" })).toBe(
      "permission denied",
    );
    expect(mensajeDeFallo(undefined)).toBe("Error sin mensaje");
    expect(mensajeDeFallo({ otra: 1 })).toBe("Error sin mensaje");
  });

  it("corta los mensajes muy largos", () => {
    expect(mensajeDeFallo("a".repeat(5000))).toHaveLength(LARGO_MENSAJE);
  });

  it("ignora el ruido del navegador", () => {
    expect(debeIgnorarse("Script error.")).toBe(true);
    expect(debeIgnorarse("ResizeObserver loop completed with undelivered notifications.")).toBe(
      true,
    );
    expect(debeIgnorarse("AbortError: The user aborted a request.")).toBe(true);
    expect(debeIgnorarse("TypeError: x is undefined")).toBe(false);
  });
});

describe("fallos: mandar cada uno una vez (GRL-828)", () => {
  it("el mismo fallo en la misma pantalla se manda una sola vez", () => {
    const enviar = vi.fn(async () => undefined);
    const a = crearApuntador(enviar);
    expect(a.apuntar(new Error("uno"), "/reservas")).toBe(true);
    expect(a.apuntar(new Error("uno"), "/reservas")).toBe(false);
    expect(a.apuntar(new Error("uno"), "/facturas")).toBe(true);
    expect(enviar).toHaveBeenCalledTimes(2);
    expect(enviar).toHaveBeenCalledWith("Error: uno", "/reservas");
  });

  it("no pasa del tope por carga y no manda el ruido", () => {
    const enviar = vi.fn(async () => undefined);
    const a = crearApuntador(enviar, 2);
    a.apuntar("Script error.", "/");
    a.apuntar("uno", "/");
    a.apuntar("dos", "/");
    expect(a.apuntar("tres", "/")).toBe(false);
    expect(enviar).toHaveBeenCalledTimes(2);
  });

  it("si mandarlo falla, no rompe nada", () => {
    const a = crearApuntador(() => Promise.reject(new Error("sin red")));
    expect(a.apuntar("uno", "/")).toBe(true);
    const b = crearApuntador(() => {
      throw new Error("sin red");
    });
    expect(b.apuntar("uno", "/")).toBe(true);
  });
});

describe("fallos: en el servidor (GRL-828)", () => {
  it("apunta las respuestas de 500 en adelante, salvo las de funciones de servidor", () => {
    expect(esFalloDeServidor(500, new Headers())).toBe(true);
    expect(esFalloDeServidor(503, new Headers({ "content-type": "text/html" }))).toBe(true);
    expect(esFalloDeServidor(500, new Headers({ "x-tss-serialized": "true" }))).toBe(false);
    expect(esFalloDeServidor(404, new Headers())).toBe(false);
    expect(esFalloDeServidor(200, new Headers())).toBe(false);
  });

  it("deja terminar la tarea con waitUntil y nunca lanza", async () => {
    const waitUntil = vi.fn();
    sinHacerEsperar({ waitUntil }, Promise.resolve());
    expect(waitUntil).toHaveBeenCalledTimes(1);
    expect(() => sinHacerEsperar(undefined, Promise.reject(new Error("x")))).not.toThrow();
    expect(() =>
      sinHacerEsperar(
        {
          waitUntil: () => {
            throw new Error("x");
          },
        },
        Promise.resolve(),
      ),
    ).not.toThrow();
  });
});
