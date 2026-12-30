import { describe, expect, it, vi } from "vitest";
import { modeloAdmiteHerramientas as delPaquete, PREFIJOS_MODELO_AGENTES as prefijosPaquete } from "../../../../paquete/src/agentes/logica";
import {
  clavesIguales,
  manejar,
  modeloAdmiteHerramientas,
  PREFIJOS_MODELO_AGENTES,
  type Ajustes,
  type Dependencias,
  type PeticionCasos,
  type ResultadoCasos,
  type ResultadoConfigurar,
} from "../../supabase/functions/agentes-control-center/manejador";

// GRL-955 · Puerta de Control Center para configurar los agentes; GRL-1012 · leer sus casos. Datos inventados.
const CLAVE = "clave-de-prueba-inventada";

const AJUSTES = {
  accion: "configurar",
  clave: "prueba-clasificar",
  version: 2,
  activo: true,
  modelo: "openai/gpt-5.6-luna",
  instrucciones: "Ojo con las fechas.",
  autonomia: "propone",
  tope_gasto_dia_micros: 5000000,
  tope_tiempo_ms: 60000,
  precio_entrada_micros_millon: 200000,
  precio_salida_micros_millon: 1000000,
};

function crear(
  opciones: {
    secreto?: string | undefined;
    resultado?: ResultadoConfigurar | Error;
    casos?: ResultadoCasos | Error;
  } = {},
) {
  const secreto = "secreto" in opciones ? opciones.secreto : CLAVE;
  const resultado = opciones.resultado ?? { version: 2, error: null };
  const configurar = vi.fn(async (_a: Ajustes) => {
    if (resultado instanceof Error) throw resultado;
    return resultado;
  });
  const resultadoCasos = opciones.casos ?? { casos: [{ id: "c-1", estado: "ok" }], error: null };
  const casos = vi.fn(async (_p: PeticionCasos) => {
    if (resultadoCasos instanceof Error) throw resultadoCasos;
    return resultadoCasos;
  });
  const deps: Dependencias = { entorno: () => secreto, configurar, casos };
  return { deps, configurar, casos };
}

function peticion(
  cuerpo: unknown,
  opciones: { metodo?: string; auth?: string | null } = {},
): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const auth = opciones.auth === undefined ? `Bearer ${CLAVE}` : opciones.auth;
  if (auth !== null) headers["Authorization"] = auth;
  const metodo = opciones.metodo ?? "POST";
  return new Request("http://localhost/agentes-control-center", {
    method: metodo,
    headers,
    ...(metodo === "GET" || metodo === "OPTIONS"
      ? {}
      : { body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo) }),
  });
}

describe("agentes-control-center, manejador", () => {
  it("204 en OPTIONS y 405 con otro método", async () => {
    const { deps } = crear();
    expect((await manejar(peticion(null, { metodo: "OPTIONS" }), deps)).status).toBe(204);
    expect((await manejar(peticion(null, { metodo: "GET" }), deps)).status).toBe(405);
  });

  it("500 si falta el secreto, sin llamar a la base", async () => {
    const { deps, configurar } = crear({ secreto: undefined });
    expect((await manejar(peticion(AJUSTES), deps)).status).toBe(500);
    expect(configurar).not.toHaveBeenCalled();
  });

  it("401 sin clave o con una clave mala", async () => {
    const { deps, configurar } = crear();
    expect((await manejar(peticion(AJUSTES, { auth: null }), deps)).status).toBe(401);
    expect((await manejar(peticion(AJUSTES, { auth: "Bearer otra" }), deps)).status).toBe(401);
    expect((await manejar(peticion(AJUSTES, { auth: CLAVE }), deps)).status).toBe(401);
    expect(configurar).not.toHaveBeenCalled();
  });

  it("400 con JSON malo, campos desconocidos, otra acción o campos que faltan", async () => {
    const { deps, configurar } = crear();
    expect((await manejar(peticion("{no"), deps)).status).toBe(400);
    expect((await manejar(peticion([AJUSTES]), deps)).status).toBe(400);
    expect((await manejar(peticion({ ...AJUSTES, crear: true }), deps)).status).toBe(400);
    expect((await manejar(peticion({ ...AJUSTES, accion: "borrar" }), deps)).status).toBe(400);
    const { tope_tiempo_ms: _quitado, ...sinTope } = AJUSTES;
    expect((await manejar(peticion(sinTope), deps)).status).toBe(400);
    expect(configurar).not.toHaveBeenCalled();
  });

  it.each([
    ["clave rara", { clave: "Con Espacios" }],
    ["versión 0", { version: 0 }],
    ["versión decimal", { version: 1.5 }],
    ["activo como texto", { activo: "sí" }],
    ["modelo vacío", { modelo: "  " }],
    ["modelo GPT-6, que no admite la respuesta con herramienta (GRL-1097)", { modelo: "openai/gpt-6-luna" }],
    ["instrucciones demasiado largas", { instrucciones: "x".repeat(20001) }],
    ["autonomía desconocida", { autonomia: "manda" }],
    ["tope de gasto negativo", { tope_gasto_dia_micros: -1 }],
    ["tope de tiempo corto", { tope_tiempo_ms: 999 }],
    ["precio como texto", { precio_entrada_micros_millon: "0,2" }],
  ])("400 con %s", async (_nombre, cambio) => {
    const { deps, configurar } = crear();
    expect((await manejar(peticion({ ...AJUSTES, ...cambio }), deps)).status).toBe(400);
    expect(configurar).not.toHaveBeenCalled();
  });

  it("un GPT-6 se rechaza con un motivo en llano (GRL-1097)", async () => {
    const { deps } = crear();
    const r = await manejar(peticion({ ...AJUSTES, modelo: "openai/gpt-6.2-sol" }), deps);
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/no sirve para los agentes.*Elige un GPT-5.6 o un Gemini/);
  });

  it("la lista de modelos es la misma que la del paquete (GRL-1097)", () => {
    expect(PREFIJOS_MODELO_AGENTES).toEqual([...prefijosPaquete]);
    for (const m of ["openai/gpt-6-luna", "openai/gpt-5.6-sol", "google/gemini-3.8-flash", "google/gemini-3-pro-image", "x"])
      expect(modeloAdmiteHerramientas(m)).toBe(delPaquete(m));
  });

  describe("Claude, en pruebas (GRL-1192)", () => {
    const CLAUDE = {
      ...AJUSTES,
      modelo: "claude-proyecto",
      tope_gasto_dia_micros: null,
      tope_tiempo_ms: null,
      precio_entrada_micros_millon: null,
      precio_salida_micros_millon: null,
    };

    it("acepta claude-proyecto sin topes ni precios y lo guarda tal cual", async () => {
      const { deps, configurar } = crear();
      expect((await manejar(peticion(CLAUDE), deps)).status).toBe(200);
      const { accion: _accion, ...esperado } = CLAUDE;
      expect(configurar).toHaveBeenCalledWith(esperado);
    });

    it.each([
      ["actuando solo", { autonomia: "actua" }],
      ["con tope de gasto", { tope_gasto_dia_micros: 5000000 }],
      ["con tope de tiempo", { tope_tiempo_ms: 60000 }],
      ["con precio de entrada", { precio_entrada_micros_millon: 1 }],
      ["con precio de salida", { precio_salida_micros_millon: 1 }],
      ["con un nombre parecido", { modelo: "claude-proyecto-2" }],
    ])("400 %s", async (_nombre, cambio) => {
      const { deps, configurar } = crear();
      expect((await manejar(peticion({ ...CLAUDE, ...cambio }), deps)).status).toBe(400);
      expect(configurar).not.toHaveBeenCalled();
    });
  });

  it("200 y la versión: manda a la base los ajustes, con el modelo sin espacios", async () => {
    const { deps, configurar } = crear();
    const r = await manejar(peticion({ ...AJUSTES, modelo: " openai/gpt-5.6-luna " }), deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, version: 2 });
    const { accion: _accion, ...esperado } = AJUSTES;
    expect(configurar).toHaveBeenCalledWith(esperado);
  });

  it("acepta topes y precios a null", async () => {
    const { deps, configurar } = crear();
    const sinTopes = {
      ...AJUSTES,
      tope_gasto_dia_micros: null,
      tope_tiempo_ms: null,
      precio_entrada_micros_millon: null,
      precio_salida_micros_millon: null,
    };
    expect((await manejar(peticion(sinTopes), deps)).status).toBe(200);
    expect(configurar).toHaveBeenCalledOnce();
  });

  it.each([
    ["P0002", 404],
    ["55000", 409],
    ["22023", 400],
    ["23514", 400],
    ["XX000", 500],
  ])("traduce el error %s de la base a %i", async (code, estado) => {
    const { deps } = crear({ resultado: { version: null, error: { code } } });
    expect((await manejar(peticion(AJUSTES), deps)).status).toBe(estado);
  });

  it("500 si la base falla o no devuelve la versión", async () => {
    expect(
      (await manejar(peticion(AJUSTES), crear({ resultado: new Error("caída") }).deps)).status,
    ).toBe(500);
    expect(
      (await manejar(peticion(AJUSTES), crear({ resultado: { version: null, error: null } }).deps))
        .status,
    ).toBe(500);
  });

  it("clavesIguales compara bien", async () => {
    expect(await clavesIguales("abc", "abc")).toBe(true);
    expect(await clavesIguales("abc", "abd")).toBe(false);
    expect(await clavesIguales("abc", "abcd")).toBe(false);
  });

  describe("casos", () => {
    const CASOS = { accion: "casos", clave: "prueba-clasificar", filtro: "corregidas", limite: 10 };

    it("401 sin clave, sin leer nada", async () => {
      const { deps, casos } = crear();
      expect((await manejar(peticion(CASOS, { auth: null }), deps)).status).toBe(401);
      expect(casos).not.toHaveBeenCalled();
    });

    it("200 con los casos; filtro y límite por defecto", async () => {
      const { deps, casos } = crear();
      const r = await manejar(peticion(CASOS), deps);
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ ok: true, casos: [{ id: "c-1", estado: "ok" }] });
      expect(casos).toHaveBeenCalledWith({ clave: "prueba-clasificar", filtro: "corregidas", limite: 10 });
      await manejar(peticion({ accion: "casos", clave: "prueba-clasificar" }), deps);
      expect(casos).toHaveBeenLastCalledWith({ clave: "prueba-clasificar", filtro: "todas", limite: 20 });
    });

    it.each([
      ["clave rara", { clave: "Con Espacios" }],
      ["filtro desconocido", { filtro: "malas" }],
      ["límite 0", { limite: 0 }],
      ["límite de más", { limite: 51 }],
      ["campo desconocido", { borrar: true }],
    ])("400 con %s", async (_nombre, cambio) => {
      const { deps, casos } = crear();
      expect((await manejar(peticion({ ...CASOS, ...cambio }), deps)).status).toBe(400);
      expect(casos).not.toHaveBeenCalled();
    });

    it("404 si el agente no existe y 500 si la base falla", async () => {
      expect((await manejar(peticion(CASOS), crear({ casos: { casos: null, error: null } }).deps)).status).toBe(404);
      expect((await manejar(peticion(CASOS), crear({ casos: new Error("caída") }).deps)).status).toBe(500);
      expect(
        (await manejar(peticion(CASOS), crear({ casos: { casos: null, error: { code: "XX000" } } }).deps)).status,
      ).toBe(500);
    });
  });
});
