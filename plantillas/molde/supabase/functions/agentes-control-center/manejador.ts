// GRL-955 · Puerta de Control Center para los agentes de IA de la app (autenticación: secreto Bearer, el mismo
// CONTROL_CENTER_WRITE_SECRET de escribir-reporte-control-center; sí de Gonzalo del 10 dic 2026).
// - `configurar`: Control Center manda la foto completa de los ajustes de un agente que ya existe (nunca crea
//   agentes) y la app la guarda en agente_config. No acepta una versión anterior a la que tiene.
// - `casos` (GRL-1012, sí de Gonzalo del 12 dic 2026): los últimos casos de un agente con su detalle, para la ficha
//   de Control Center. Solo lee. Lo que entra y sale es lo que guarda el rastro del agente, sin datos de personas.
// Sin importaciones de Deno: las dependencias se inyectan para poder probarlo.

export interface Ajustes {
  clave: string;
  version: number;
  activo: boolean;
  modelo: string;
  instrucciones: string;
  autonomia: "propone" | "actua";
  tope_gasto_dia_micros: number | null;
  tope_tiempo_ms: number | null;
  precio_entrada_micros_millon: number | null;
  precio_salida_micros_millon: number | null;
}

export interface ResultadoConfigurar {
  version: number | null;
  error: { code?: string | null | undefined } | null;
}

export type FiltroCasos = "todas" | "aciertos" | "corregidas" | "rechazadas" | "fallos";

export interface PeticionCasos {
  clave: string;
  filtro: FiltroCasos;
  limite: number;
}

export interface ResultadoCasos {
  /** Los casos; null si el agente no existe. */
  casos: unknown[] | null;
  error: { code?: string | null | undefined } | null;
}

export interface Dependencias {
  /** Lee una variable de entorno (se llama dentro del manejador, nunca al cargar el módulo). */
  entorno: (nombre: string) => string | undefined;
  /** Llama a public.agente_configurar_desde_control_center(...) con la clave de servicio. */
  configurar: (ajustes: Ajustes) => Promise<ResultadoConfigurar>;
  /** Llama a public.agente_casos_para_control_center(...) con la clave de servicio. */
  casos: (peticion: PeticionCasos) => Promise<ResultadoCasos>;
}

export const MAX_INSTRUCCIONES = 20000;
const CLAVE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const AUTONOMIAS: readonly string[] = ["propone", "actua"];
const CAMPOS: readonly string[] = [
  "accion",
  "clave",
  "version",
  "activo",
  "modelo",
  "instrucciones",
  "autonomia",
  "tope_gasto_dia_micros",
  "tope_tiempo_ms",
  "precio_entrada_micros_millon",
  "precio_salida_micros_millon",
];

const CAMPOS_CASOS: readonly string[] = ["accion", "clave", "filtro", "limite"];
const FILTROS: readonly string[] = ["todas", "aciertos", "corregidas", "rechazadas", "fallos"];
export const MAX_CASOS = 50;

const CABECERAS = { "Content-Type": "application/json", "Cache-Control": "no-store" };

function responder(estado: number, cuerpo?: Record<string, unknown>): Response {
  if (estado === 204) return new Response(null, { status: 204, headers: CABECERAS });
  return new Response(JSON.stringify(cuerpo ?? {}), { status: estado, headers: CABECERAS });
}

async function huella(valor: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(valor)));
}

/** Comparación en tiempo constante: se comparan los SHA-256 (siempre de la misma longitud) byte a byte. */
export async function clavesIguales(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([huella(a), huella(b)]);
  let diferencia = 0;
  for (let i = 0; i < ha.length; i++) diferencia |= (ha[i] ?? 0) ^ (hb[i] ?? 1);
  return diferencia === 0;
}

function enteroONulo(valor: unknown, minimo: number, maximo: number): valor is number | null {
  return (
    valor === null ||
    (typeof valor === "number" && Number.isSafeInteger(valor) && valor >= minimo && valor <= maximo)
  );
}

/**
 * Copia de `modeloAdmiteHerramientas` de kit-apps-gonzalo/agentes (esta función de servidor no importa el paquete).
 * Una prueba del molde comprueba que las dos dicen lo mismo (GRL-1097).
 */
export const PREFIJOS_MODELO_AGENTES = ["openai/gpt-5", "openai/chat-latest", "google/gemini-"];
export function modeloAdmiteHerramientas(modelo: string): boolean {
  const m = modelo.trim().toLowerCase();
  if (/(image|tts|embedding|transcribe|veo)/.test(m)) return false;
  return PREFIJOS_MODELO_AGENTES.some((p) => m.startsWith(p));
}

/**
 * GRL-1192: «Claude, en pruebas»: Claude trabajando desde el proyecto de la app, sin la IA de Lovable. No es un modelo de
 * la pasarela: solo vale con «propone» y sin topes ni precios. Control Center solo lo manda a los agentes de ese tipo.
 */
export const MODELO_CLAUDE = "claude-proyecto";

/** Comprueba el cuerpo de `configurar`. Devuelve los ajustes o el motivo del rechazo. */
export function leerAjustes(campos: Record<string, unknown>): Ajustes | string {
  const clave = campos["clave"];
  if (typeof clave !== "string" || clave.length > 60 || !CLAVE.test(clave))
    return "Clave no válida.";
  const version = campos["version"];
  if (
    typeof version !== "number" ||
    !Number.isSafeInteger(version) ||
    version < 1 ||
    version > 2147483647
  ) {
    return "Versión no válida.";
  }
  if (typeof campos["activo"] !== "boolean") return "Falta si está activo.";
  const modelo = campos["modelo"];
  if (typeof modelo !== "string" || modelo.trim().length === 0 || modelo.trim().length > 120) {
    return "Modelo no válido.";
  }
  // GRL-1097: un modelo que no admite la respuesta con herramienta (los GPT-6) se rechaza aquí, al elegirlo.
  const esClaude = modelo.trim() === MODELO_CLAUDE;
  if (!esClaude && !modeloAdmiteHerramientas(modelo)) {
    return `El modelo ${modelo.trim()} no sirve para los agentes: no admite la respuesta con herramienta (los GPT-6 no la admiten). Elige un GPT-5.6 o un Gemini.`;
  }
  const instrucciones = campos["instrucciones"];
  if (typeof instrucciones !== "string" || instrucciones.length > MAX_INSTRUCCIONES) {
    return "Instrucciones no válidas.";
  }
  const autonomia = campos["autonomia"];
  if (typeof autonomia !== "string" || !AUTONOMIAS.includes(autonomia))
    return "Autonomía no válida.";
  const topeGasto = campos["tope_gasto_dia_micros"];
  const topeTiempo = campos["tope_tiempo_ms"];
  const precioEntrada = campos["precio_entrada_micros_millon"];
  const precioSalida = campos["precio_salida_micros_millon"];
  if (!enteroONulo(topeGasto, 0, Number.MAX_SAFE_INTEGER)) return "Tope de gasto no válido.";
  if (!enteroONulo(topeTiempo, 1000, 300000)) return "Tope de tiempo no válido.";
  if (!enteroONulo(precioEntrada, 0, Number.MAX_SAFE_INTEGER))
    return "Precio de entrada no válido.";
  if (!enteroONulo(precioSalida, 0, Number.MAX_SAFE_INTEGER)) return "Precio de salida no válido.";
  if (
    esClaude &&
    (autonomia !== "propone" ||
      topeGasto !== null ||
      topeTiempo !== null ||
      precioEntrada !== null ||
      precioSalida !== null)
  ) {
    return "Claude solo propone y va sin topes ni precios.";
  }
  return {
    clave,
    version,
    activo: campos["activo"] as boolean,
    modelo: modelo.trim(),
    instrucciones,
    autonomia: autonomia as Ajustes["autonomia"],
    tope_gasto_dia_micros: topeGasto,
    tope_tiempo_ms: topeTiempo,
    precio_entrada_micros_millon: precioEntrada,
    precio_salida_micros_millon: precioSalida,
  };
}

/** Comprueba el cuerpo de `casos`. Devuelve la petición o el motivo del rechazo. */
export function leerPeticionCasos(campos: Record<string, unknown>): PeticionCasos | string {
  const clave = campos["clave"];
  if (typeof clave !== "string" || clave.length > 60 || !CLAVE.test(clave))
    return "Clave no válida.";
  const filtro = campos["filtro"] ?? "todas";
  if (typeof filtro !== "string" || !FILTROS.includes(filtro)) return "Filtro no válido.";
  const limite = campos["limite"] ?? 20;
  if (
    typeof limite !== "number" ||
    !Number.isSafeInteger(limite) ||
    limite < 1 ||
    limite > MAX_CASOS
  ) {
    return "Límite no válido.";
  }
  return { clave, filtro: filtro as FiltroCasos, limite };
}

async function manejarCasos(
  campos: Record<string, unknown>,
  deps: Dependencias,
): Promise<Response> {
  if (Object.keys(campos).some((k) => !CAMPOS_CASOS.includes(k))) {
    return responder(400, { error: "Campos desconocidos." });
  }
  const peticion = leerPeticionCasos(campos);
  if (typeof peticion === "string") return responder(400, { error: peticion });
  let resultado: ResultadoCasos;
  try {
    resultado = await deps.casos(peticion);
  } catch {
    return responder(500, { error: "Error del servidor." });
  }
  if (resultado.error) {
    if (resultado.error.code === "22023") return responder(400, { error: "Filtro no válido." });
    return responder(500, { error: "Error del servidor." });
  }
  if (resultado.casos === null) return responder(404, { error: "No existe ese agente." });
  return responder(200, { ok: true, casos: resultado.casos });
}

export async function manejar(req: Request, deps: Dependencias): Promise<Response> {
  if (req.method === "OPTIONS") return responder(204);
  if (req.method !== "POST") return responder(405, { error: "Método no permitido." });

  const secreto = deps.entorno("CONTROL_CENTER_WRITE_SECRET");
  if (!secreto) return responder(500, { error: "Error del servidor." });

  const coincide = /^Bearer (.+)$/.exec(req.headers.get("Authorization") ?? "");
  if (!coincide || !(await clavesIguales(coincide[1] ?? "", secreto))) {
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
  if (campos["accion"] === "casos") return manejarCasos(campos, deps);
  if (Object.keys(campos).some((k) => !CAMPOS.includes(k))) {
    return responder(400, { error: "Campos desconocidos." });
  }
  if (campos["accion"] !== "configurar") return responder(400, { error: "Acción no válida." });
  // Es la foto completa: todos los campos son obligatorios (los topes y precios, null si no hay).
  if (CAMPOS.some((k) => !(k in campos))) return responder(400, { error: "Faltan campos." });

  const ajustes = leerAjustes(campos);
  if (typeof ajustes === "string") return responder(400, { error: ajustes });

  let resultado: ResultadoConfigurar;
  try {
    resultado = await deps.configurar(ajustes);
  } catch {
    return responder(500, { error: "Error del servidor." });
  }
  if (resultado.error) {
    // Se distingue por SQLSTATE, no por el texto del error.
    const codigo = resultado.error.code;
    if (codigo === "P0002") return responder(404, { error: "No existe ese agente." });
    if (codigo === "55000") {
      return responder(409, { error: "La app ya tiene una versión más nueva." });
    }
    if (codigo === "22023") {
      return responder(400, { error: "Este agente no admite esa autonomía." });
    }
    if (codigo === "23514" || codigo === "23502") {
      return responder(400, { error: "Ajustes no válidos." });
    }
    return responder(500, { error: "Error del servidor." });
  }
  if (resultado.version === null) return responder(500, { error: "Error del servidor." });
  return responder(200, { ok: true, version: resultado.version });
}
