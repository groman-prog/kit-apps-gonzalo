import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  igualesEnTiempoConstante,
  manejar,
  type Dependencias,
  type ResultadoCierre,
  type ResultadoRpc,
} from "../../supabase/functions/escribir-reporte-control-center/manejador";

const CLAVE = "clave-de-prueba-inventada";
const ID = "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e";
const ID_MENSAJE = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";

function crear(
  opciones: {
    secreto?: string | undefined;
    rpc?: ResultadoRpc | Error;
    cierre?: ResultadoCierre | Error;
    reapertura?: ResultadoCierre | Error;
  } = {},
) {
  const secreto = "secreto" in opciones ? opciones.secreto : CLAVE;
  const rpc = opciones.rpc ?? { data: ID_MENSAJE, error: null };
  const llamarRpc = vi.fn(async () => {
    if (rpc instanceof Error) throw rpc;
    return rpc;
  });
  const cierre = opciones.cierre ?? { error: null };
  const cerrarReporte = vi.fn(async () => {
    if (cierre instanceof Error) throw cierre;
    return cierre;
  });
  const reapertura = opciones.reapertura ?? { error: null };
  const reabrirReporte = vi.fn(async () => {
    if (reapertura instanceof Error) throw reapertura;
    return reapertura;
  });
  const deps: Dependencias = { entorno: () => secreto, llamarRpc, cerrarReporte, reabrirReporte };
  return { deps, llamarRpc, cerrarReporte, reabrirReporte };
}

function peticion(
  cuerpo: unknown,
  opciones: { metodo?: string; auth?: string | null } = {},
): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const auth = opciones.auth === undefined ? `Bearer ${CLAVE}` : opciones.auth;
  if (auth !== null) headers["Authorization"] = auth;
  const metodo = opciones.metodo ?? "POST";
  return new Request("http://localhost/escribir-reporte-control-center", {
    method: metodo,
    headers,
    ...(metodo === "GET" || metodo === "HEAD" || metodo === "OPTIONS"
      ? {}
      : { body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo) }),
  });
}

describe("escribir-reporte-control-center, manejador", () => {
  it("405 con un método que no es POST", async () => {
    const { deps, llamarRpc } = crear();
    const r = await manejar(peticion(null, { metodo: "GET" }), deps);
    expect(r.status).toBe(405);
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it("OPTIONS responde 204", async () => {
    const { deps } = crear();
    const r = await manejar(peticion(null, { metodo: "OPTIONS" }), deps);
    expect(r.status).toBe(204);
  });

  it("500 sin dar detalles si falta el secreto", async () => {
    const { deps, llamarRpc } = crear({ secreto: undefined });
    const r = await manejar(peticion({ reporte_id: ID, texto: "Hola" }), deps);
    expect(r.status).toBe(500);
    expect(await r.text()).not.toContain("CONTROL_CENTER_WRITE_SECRET");
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it("401 sin cabecera", async () => {
    const { deps, llamarRpc } = crear();
    const r = await manejar(peticion({ reporte_id: ID, texto: "Hola" }, { auth: null }), deps);
    expect(r.status).toBe(401);
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it("401 con clave mala o sin prefijo Bearer", async () => {
    const { deps, llamarRpc } = crear();
    const mala = await manejar(
      peticion({ reporte_id: ID, texto: "Hola" }, { auth: "Bearer otra-clave" }),
      deps,
    );
    const sinPrefijo = await manejar(
      peticion({ reporte_id: ID, texto: "Hola" }, { auth: CLAVE }),
      deps,
    );
    expect(mala.status).toBe(401);
    expect(sinPrefijo.status).toBe(401);
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it.each([
    ["uuid no válido", { reporte_id: "no-es-uuid", texto: "Hola" }],
    ["falta reporte_id", { texto: "Hola" }],
    ["texto vacío", { reporte_id: ID, texto: "   " }],
    ["falta el texto", { reporte_id: ID }],
    ["texto de más de 1000 caracteres", { reporte_id: ID, texto: "a".repeat(1001) }],
    ["campo desconocido", { reporte_id: ID, texto: "Hola", extra: 1 }],
    ["texto que no es cadena", { reporte_id: ID, texto: 5 }],
  ])("400 con %s", async (_nombre, cuerpo) => {
    const { deps, llamarRpc } = crear();
    const r = await manejar(peticion(cuerpo), deps);
    expect(r.status).toBe(400);
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it("400 con JSON roto", async () => {
    const { deps } = crear();
    const r = await manejar(peticion("{no es json"), deps);
    expect(r.status).toBe(400);
  });

  it("acepta un texto de exactamente 1000 caracteres", async () => {
    const { deps, llamarRpc } = crear();
    const r = await manejar(peticion({ reporte_id: ID, texto: "a".repeat(1000) }), deps);
    expect(r.status).toBe(200);
    expect(llamarRpc).toHaveBeenCalledTimes(1);
  });

  it("404 si el reporte no existe (P0002)", async () => {
    const { deps } = crear({ rpc: { data: null, error: { code: "P0002" } } });
    const r = await manejar(peticion({ reporte_id: ID, texto: "Hola" }), deps);
    expect(r.status).toBe(404);
  });

  it("409 si el reporte está cerrado (55000)", async () => {
    const { deps } = crear({ rpc: { data: null, error: { code: "55000" } } });
    const r = await manejar(peticion({ reporte_id: ID, texto: "Hola" }), deps);
    expect(r.status).toBe(409);
  });

  it("500 genérico con otro error o si la llamada falla", async () => {
    const otro = crear({ rpc: { data: null, error: { code: "XX000" } } });
    const r1 = await manejar(peticion({ reporte_id: ID, texto: "Hola" }), otro.deps);
    expect(r1.status).toBe(500);
    const falla = crear({ rpc: new Error("detalle interno") });
    const r2 = await manejar(peticion({ reporte_id: ID, texto: "Hola" }), falla.deps);
    expect(r2.status).toBe(500);
    expect(await r2.text()).not.toContain("detalle interno");
  });

  it("200 con id_mensaje y llama a la RPC con el texto recortado", async () => {
    const { deps, llamarRpc } = crear();
    const r = await manejar(peticion({ reporte_id: ID, texto: "  Hola, ya lo miramos.  " }), deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, id_mensaje: ID_MENSAJE });
    expect(llamarRpc).toHaveBeenCalledWith(ID, "Hola, ya lo miramos.", null);
  });

  it("GRL-799: pasa en_curso y resuelto a la RPC", async () => {
    for (const estado of ["en_curso", "resuelto"]) {
      const { deps, llamarRpc } = crear();
      const r = await manejar(peticion({ reporte_id: ID, texto: "Hola", estado }), deps);
      expect(r.status).toBe(200);
      expect(llamarRpc).toHaveBeenCalledWith(ID, "Hola", estado);
    }
  });

  it("GRL-799: 400 con un estado que no es en_curso ni resuelto, sin llamar a la RPC", async () => {
    const { deps, llamarRpc } = crear();
    for (const estado of ["cerrado", "nuevo", "denegado", "", null, 1]) {
      const r = await manejar(peticion({ reporte_id: ID, texto: "Hola", estado }), deps);
      expect(r.status).toBe(400);
    }
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it("GRL-799: 400 si la base rechaza el estado (22023)", async () => {
    const { deps } = crear({ rpc: { data: null, error: { code: "22023" } } });
    const r = await manejar(peticion({ reporte_id: ID, texto: "Hola", estado: "resuelto" }), deps);
    expect(r.status).toBe(400);
  });

  it("GRL-799: 400 si la base aún no tiene p_estado (PGRST202), para repetir sin estado", async () => {
    const { deps } = crear({ rpc: { data: null, error: { code: "PGRST202" } } });
    const r = await manejar(peticion({ reporte_id: ID, texto: "Hola", estado: "en_curso" }), deps);
    expect(r.status).toBe(400);
    const sin = crear({ rpc: { data: null, error: { code: "PGRST202" } } });
    expect((await manejar(peticion({ reporte_id: ID, texto: "Hola" }), sin.deps)).status).toBe(500);
  });

  it("GRL-904: cierra sin texto, con 200, sin llamar al envío de mensajes", async () => {
    const { deps, llamarRpc, cerrarReporte } = crear();
    const r = await manejar(peticion({ reporte_id: ID, estado: "cerrado" }), deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(cerrarReporte).toHaveBeenCalledTimes(1);
    expect(cerrarReporte).toHaveBeenCalledWith(ID);
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it("GRL-904: 409 si ya estaba cerrado, 404 si no existe, 500 con otro error", async () => {
    const ya = crear({ cierre: { error: { code: "55000" } } });
    expect((await manejar(peticion({ reporte_id: ID, estado: "cerrado" }), ya.deps)).status).toBe(
      409,
    );
    const no = crear({ cierre: { error: { code: "P0002" } } });
    expect((await manejar(peticion({ reporte_id: ID, estado: "cerrado" }), no.deps)).status).toBe(
      404,
    );
    const otro = crear({ cierre: { error: { code: "XX000" } } });
    expect((await manejar(peticion({ reporte_id: ID, estado: "cerrado" }), otro.deps)).status).toBe(
      500,
    );
    const falla = crear({ cierre: new Error("detalle interno") });
    const r = await manejar(peticion({ reporte_id: ID, estado: "cerrado" }), falla.deps);
    expect(r.status).toBe(500);
    expect(await r.text()).not.toContain("detalle interno");
    for (const c of [ya, no, otro, falla]) expect(c.cerrarReporte).toHaveBeenCalledTimes(1);
  });

  it("GRL-904: 401 sin clave válida al cerrar, sin llamar a nada", async () => {
    const { deps, cerrarReporte, llamarRpc } = crear();
    const r = await manejar(
      peticion({ reporte_id: ID, estado: "cerrado" }, { auth: "Bearer otra" }),
      deps,
    );
    expect(r.status).toBe(401);
    expect(cerrarReporte).not.toHaveBeenCalled();
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it.each([
    ["con texto", { reporte_id: ID, estado: "cerrado", texto: "Hola" }],
    ["uuid no válido", { reporte_id: "no-es-uuid", estado: "cerrado" }],
    ["campo desconocido", { reporte_id: ID, estado: "cerrado", extra: 1 }],
  ])("GRL-904: 400 al cerrar %s", async (_n, cuerpo) => {
    const { deps, cerrarReporte, llamarRpc } = crear();
    const r = await manejar(peticion(cuerpo), deps);
    expect(r.status).toBe(400);
    expect(cerrarReporte).not.toHaveBeenCalled();
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it("GRL-904: el envío con texto no pasa por el cierre", async () => {
    const { deps, cerrarReporte } = crear();
    await manejar(peticion({ reporte_id: ID, texto: "Hola" }), deps);
    await manejar(peticion({ reporte_id: ID, texto: "Hola", estado: "resuelto" }), deps);
    expect(cerrarReporte).not.toHaveBeenCalled();
  });

  it("GRL-971: reabre sin texto, con 200, sin cerrar ni escribir", async () => {
    const { deps, llamarRpc, cerrarReporte, reabrirReporte } = crear();
    const r = await manejar(peticion({ reporte_id: ID, accion: "reabrir" }), deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, estado: "en_curso" });
    expect(reabrirReporte).toHaveBeenCalledWith(ID);
    expect(cerrarReporte).not.toHaveBeenCalled();
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it("GRL-971: 409 si no estaba cerrado, 404 si no existe, 500 con otro error", async () => {
    const no = crear({ reapertura: { error: { code: "55000" } } });
    expect((await manejar(peticion({ reporte_id: ID, accion: "reabrir" }), no.deps)).status).toBe(
      409,
    );
    const nada = crear({ reapertura: { error: { code: "P0002" } } });
    expect((await manejar(peticion({ reporte_id: ID, accion: "reabrir" }), nada.deps)).status).toBe(
      404,
    );
    const falla = crear({ reapertura: new Error("detalle interno") });
    const r = await manejar(peticion({ reporte_id: ID, accion: "reabrir" }), falla.deps);
    expect(r.status).toBe(500);
    expect(await r.text()).not.toContain("detalle interno");
  });

  it.each([
    ["con texto", { reporte_id: ID, accion: "reabrir", texto: "Hola" }],
    ["con estado", { reporte_id: ID, accion: "reabrir", estado: "cerrado" }],
    ["otra acción", { reporte_id: ID, accion: "borrar" }],
  ])("GRL-971: 400 al reabrir %s", async (_n, cuerpo) => {
    const { deps, cerrarReporte, llamarRpc, reabrirReporte } = crear();
    const r = await manejar(peticion(cuerpo), deps);
    expect(r.status).toBe(400);
    expect(reabrirReporte).not.toHaveBeenCalled();
    expect(cerrarReporte).not.toHaveBeenCalled();
    expect(llamarRpc).not.toHaveBeenCalled();
  });

  it("GRL-971: 401 sin clave válida al reabrir", async () => {
    const { deps, reabrirReporte } = crear();
    const r = await manejar(
      peticion({ reporte_id: ID, accion: "reabrir" }, { auth: "Bearer otra" }),
      deps,
    );
    expect(r.status).toBe(401);
    expect(reabrirReporte).not.toHaveBeenCalled();
  });

  it("compara en tiempo constante: iguales y distintos", () => {
    expect(igualesEnTiempoConstante("abc", "abc")).toBe(true);
    expect(igualesEnTiempoConstante("abc", "abd")).toBe(false);
    expect(igualesEnTiempoConstante("abc", "abcd")).toBe(false);
    expect(igualesEnTiempoConstante("", "a")).toBe(false);
  });
});

describe("escribir-reporte-control-center, archivos", () => {
  const sql = readFileSync(
    "supabase/migrations/20261209000102_escribir_reporte_control_center.sql",
    "utf8",
  );
  const FUNC = "public.escribir_mensaje_reporte_control_center(uuid, text)";

  it("la migración revoca a public, anon y authenticated y da execute solo a service_role", () => {
    expect(sql).toContain(`revoke all on function ${FUNC} from public, anon, authenticated;`);
    expect(sql).toContain(`grant execute on function ${FUNC} to service_role;`);
    const concesiones = sql.match(/grant execute on function[^;]*;/gi) ?? [];
    expect(concesiones).toHaveLength(1);
  });

  it("la función es security definer, con search_path fijo y sin auth.uid()", () => {
    expect(sql).toMatch(/security definer/i);
    expect(sql).toMatch(/set search_path = ''/i);
    expect(sql).not.toMatch(/auth\.uid\(\)/i);
  });

  it("escribe como admin sin cambiar el estado ni tocar otras funciones", () => {
    expect(sql).toContain("'admin'");
    expect(sql).not.toMatch(/set\s+estado/i);
    expect(sql).not.toMatch(
      /create or replace function public\.(responder_reporte_admin|publicar_respuesta_reporte)/i,
    );
    expect(sql).toContain("errcode = 'P0002'");
    expect(sql).toContain("errcode = '55000'");
  });

  it("GRL-904: la función de cierre es aditiva, solo service_role, sin mensajes ni avisos", () => {
    const cierre = readFileSync(
      "supabase/migrations/20261209000105_cerrar_reporte_control_center.sql",
      "utf8",
    );
    const F = "public.cerrar_reporte_control_center(uuid)";
    expect(cierre).toContain(`revoke all on function ${F} from public, anon, authenticated;`);
    expect(cierre).toContain(`grant execute on function ${F} to service_role;`);
    expect(cierre.match(/grant execute on function[^;]*;/gi) ?? []).toHaveLength(1);
    expect(cierre).toMatch(/security definer/i);
    expect(cierre).toMatch(/set search_path = ''/i);
    expect(cierre).not.toMatch(/auth\.uid\(\)/i);
    expect(cierre).not.toMatch(/insert\s+into/i);
    expect(cierre).toContain("errcode = 'P0002'");
    expect(cierre).toContain("errcode = '55000'");
  });

  it("config.toml deja la función con verify_jwt = false", () => {
    // En el molde va en config.toml.molde: Lovable crea config.toml al activar Cloud y se le añade este bloque.
    const ruta = existsSync("supabase/config.toml")
      ? "supabase/config.toml"
      : "supabase/config.toml.molde";
    const toml = readFileSync(ruta, "utf8");
    expect(toml).toMatch(/\[functions\.escribir-reporte-control-center\]\s*\nverify_jwt = false/);
  });

  it("el manejador lee el secreto dentro de la función y no registra nada", () => {
    const codigo = readFileSync(
      "supabase/functions/escribir-reporte-control-center/manejador.ts",
      "utf8",
    );
    expect(codigo).not.toMatch(/console\./);
    expect(codigo).not.toContain("Deno.env");
  });
});

describe("migración GRL-971 (reabrir)", () => {
  const sql = readFileSync(
    "supabase/migrations/20261210000108_reabrir_reporte_control_center.sql",
    "utf8",
  );
  const FUNC = "public.reabrir_reporte_control_center(uuid)";
  it("solo service_role la ejecuta y es security definer con search_path fijo", () => {
    expect(sql).toContain(`revoke all on function ${FUNC} from public, anon, authenticated;`);
    expect(sql).toContain(`grant execute on function ${FUNC} to service_role;`);
    expect(sql.match(/grant execute on function[^;]*;/gi) ?? []).toHaveLength(1);
    expect(sql).toMatch(/security definer/i);
    expect(sql).toMatch(/set search_path = /i);
    expect(sql).not.toMatch(/auth\.uid\(\)/i);
  });
  it("solo pasa de cerrado a en_curso, sin mensajes ni avisos", () => {
    expect(sql).toContain("set estado = 'en_curso'");
    expect(sql).toMatch(/is distinct from 'cerrado'/);
    expect(sql).not.toMatch(/insert into/i);
  });
  it("tiene su deshacer", () => {
    expect(
      readFileSync("supabase/deshacer/20261210000108_reabrir_reporte_control_center.sql", "utf8"),
    ).toContain("drop function if exists public.reabrir_reporte_control_center(uuid);");
  });
});
