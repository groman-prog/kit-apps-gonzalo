// GRL-955 · Puerta de Control Center para los agentes de IA: configurar (GRL-955) y leer sus casos (GRL-1012).
// La lógica vive en manejador.ts.
// Autenticación: secreto CONTROL_CENTER_WRITE_SECRET (verify_jwt = false en supabase/config.toml).
import { createClient } from "npm:@supabase/supabase-js@2";
import { manejar } from "./manejador.ts";

function servicio() {
  const url = Deno.env.get("SUPABASE_URL");
  const clave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !clave) throw new Error("Falta la configuración de Supabase.");
  return createClient(url, clave, { auth: { persistSession: false } });
}

Deno.serve((req) =>
  manejar(req, {
    entorno: (nombre) => Deno.env.get(nombre),
    configurar: async (a) => {
      const cliente = servicio();
      const { data, error } = await cliente.rpc("agente_configurar_desde_control_center", {
        p_clave: a.clave,
        p_version: a.version,
        p_activo: a.activo,
        p_modelo: a.modelo,
        p_instrucciones: a.instrucciones,
        p_autonomia: a.autonomia,
        p_tope_gasto_dia_micros: a.tope_gasto_dia_micros,
        p_tope_tiempo_ms: a.tope_tiempo_ms,
        p_precio_entrada_micros_millon: a.precio_entrada_micros_millon,
        p_precio_salida_micros_millon: a.precio_salida_micros_millon,
      });
      return {
        version: typeof data === "number" ? data : null,
        error: error ? { code: error.code } : null,
      };
    },
    casos: async (p) => {
      const { data, error } = await servicio().rpc("agente_casos_para_control_center", {
        _clave: p.clave,
        _filtro: p.filtro,
        _limite: p.limite,
      });
      return {
        casos: Array.isArray(data) ? data : null,
        error: error ? { code: error.code } : null,
      };
    },
  }),
);
