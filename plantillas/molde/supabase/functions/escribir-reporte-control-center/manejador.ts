// GRL-773 · Manejador de la puerta de escritura de reportes para Control Center.
// Sin importaciones de Deno: las dependencias se inyectan para poder probarlo.
// GRL-904: acepta además `{ reporte_id, estado: "cerrado" }` sin texto: cierra el reporte sin escribir nada.
// GRL-971: acepta además `{ reporte_id, accion: "reabrir" }` sin texto: lo saca de `cerrado` (en_curso).
// GRL-799: acepta además un `estado` opcional (`en_curso` o `resuelto`) que la RPC aplica con el mensaje.

export interface ResultadoRpc {
  data: string | null;
  error: { code?: string | undefined } | null;
}

/** Estados que Control Center puede pedir al contestar (GRL-799). */
export type EstadoControlCenter = "en_curso" | "resuelto";
const ESTADOS: readonly string[] = ["en_curso", "resuelto"];

export interface Dependencias {
  /** Lee una variable de entorno (se llama dentro del manejador, nunca al cargar el módulo). */
  entorno: (nombre: string) => string | undefined;
  /**
   * Llama a public.escribir_mensaje_reporte_control_center(p_reporte_id, p_texto[, p_estado]).
   * `estado` null: la llamada de siempre, con dos argumentos.
   */
  llamarRpc: (
    reporteId: string,
    texto: string,
    estado: EstadoControlCenter | null,
  ) => Promise<ResultadoRpc>;
  /** Llama a public.cerrar_reporte_control_center(p_reporte_id): cierra sin mensaje ni aviso (GRL-904). */
  cerrarReporte: (reporteId: string) => Promise<ResultadoCierre>;
  /** Llama a public.reabrir_reporte_control_center(p_reporte_id): de `cerrado` a `en_curso` (GRL-971). */
  reabrirReporte: (reporteId: string) => Promise<ResultadoCierre>;
}

export interface ResultadoCierre {
  error: { code?: string | undefined } | null;
}

export const MAX_TEXTO = 1000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CABECERAS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};

function responder(estado: number, cuerpo?: Record<string, unknown>): Response {
  if (estado === 204) return new Response(null, { status: 204, headers: CABECERAS });
  return new Response(JSON.stringify(cuerpo ?? {}), { status: estado, headers: CABECERAS });
}

/** Compara dos textos en tiempo constante respecto al contenido (recorre siempre la longitud mayor). */
export function igualesEnTiempoConstante(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  const largo = Math.max(x.length, y.length);
  let diferencia = x.length ^ y.length;
  for (let i = 0; i < largo; i++) {
    diferencia |= (x[i] ?? 0) ^ (y[i] ?? 0);
  }
  return diferencia === 0;
}

export async function manejar(req: Request, deps: Dependencias): Promise<Response> {
  if (req.method === "OPTIONS") return responder(204);
  if (req.method !== "POST") return responder(405, { error: "Método no permitido." });

  const secreto = deps.entorno("CONTROL_CENTER_WRITE_SECRET");
  if (!secreto) return responder(500, { error: "Error del servidor." });

  const cabecera = req.headers.get("Authorization") ?? "";
  const coincide = /^Bearer (.+)$/.exec(cabecera);
  const clave = coincide?.[1];
  if (!clave || !igualesEnTiempoConstante(clave, secreto)) {
    return responder(401, { error: "No autorizado." });
  }

  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    return responder(400, { error: "JSON no válido." });
  }
  if (typeof cuerpo !== "object" || cuerpo === null || Array.isArray(cuerpo)) {
    return responder(400, { error: "Cuerpo no válido." });
  }
  const campos = cuerpo as Record<string, unknown>;
  if (
    Object.keys(campos).some(
      (k) => k !== "reporte_id" && k !== "texto" && k !== "estado" && k !== "accion",
    )
  ) {
    return responder(400, { error: "Campos desconocidos." });
  }
  const reporteId = campos["reporte_id"];
  const textoBruto = campos["texto"];
  if (typeof reporteId !== "string" || !UUID.test(reporteId)) {
    return responder(400, { error: "reporte_id no es un uuid válido." });
  }
  if (campos["accion"] !== undefined) {
    // GRL-971: reabrir va solo, sin texto ni estado: saca el reporte de `cerrado` sin escribir nada.
    if (campos["accion"] !== "reabrir" || Object.keys(campos).length !== 2) {
      return responder(400, { error: "Para reabrir solo se envían reporte_id y accion." });
    }
    let vuelta: ResultadoCierre;
    try {
      vuelta = await deps.reabrirReporte(reporteId);
    } catch {
      return responder(500, { error: "Error del servidor." });
    }
    if (vuelta.error) {
      if (vuelta.error.code === "P0002") return responder(404, { error: "No existe ese reporte." });
      if (vuelta.error.code === "55000")
        return responder(409, { error: "El reporte no estaba cerrado." });
      return responder(500, { error: "Error del servidor." });
    }
    return responder(200, { ok: true, estado: "en_curso" });
  }
  if (campos["estado"] === "cerrado") {
    // Cerrar no lleva texto: con texto no es el cuerpo esperado.
    if (textoBruto !== undefined) {
      return responder(400, { error: "Cerrar no admite texto." });
    }
    let cierre: ResultadoCierre;
    try {
      cierre = await deps.cerrarReporte(reporteId);
    } catch {
      return responder(500, { error: "Error del servidor." });
    }
    if (cierre.error) {
      if (cierre.error.code === "P0002") return responder(404, { error: "No existe ese reporte." });
      if (cierre.error.code === "55000")
        return responder(409, { error: "El reporte ya estaba cerrado." });
      return responder(500, { error: "Error del servidor." });
    }
    return responder(200, { ok: true });
  }
  if (typeof textoBruto !== "string") {
    return responder(400, { error: "Falta el texto." });
  }
  const texto = textoBruto.trim();
  if (texto.length === 0) return responder(400, { error: "El texto está vacío." });
  if (texto.length > MAX_TEXTO) {
    return responder(400, { error: `El texto supera ${MAX_TEXTO} caracteres.` });
  }
  const estadoBruto = campos["estado"];
  if (
    estadoBruto !== undefined &&
    (typeof estadoBruto !== "string" || !ESTADOS.includes(estadoBruto))
  ) {
    return responder(400, { error: "Estado no válido." });
  }
  const estado = (estadoBruto ?? null) as EstadoControlCenter | null;

  let resultado: ResultadoRpc;
  try {
    resultado = await deps.llamarRpc(reporteId, texto, estado);
  } catch {
    return responder(500, { error: "Error del servidor." });
  }
  if (resultado.error) {
    // Se distingue por SQLSTATE, no por el texto del error.
    if (resultado.error.code === "P0002")
      return responder(404, { error: "No existe ese reporte." });
    if (resultado.error.code === "55000")
      return responder(409, { error: "El reporte está cerrado." });
    if (resultado.error.code === "22023") return responder(400, { error: "Estado no válido." });
    // La base aún no tiene `p_estado` (PostgREST no encuentra la función con ese argumento): 400, y
    // Control Center repite el envío sin el estado.
    if (estado && resultado.error.code === "PGRST202") {
      return responder(400, { error: "Esta app aún no acepta el estado." });
    }
    return responder(500, { error: "Error del servidor." });
  }
  if (!resultado.data) return responder(500, { error: "Error del servidor." });
  return responder(200, { ok: true, id_mensaje: resultado.data });
}
