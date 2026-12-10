// GRL-904: añade el cierre sin texto (`cerrarReporte`).
// GRL-773 · Puerta de escritura de reportes para Control Center (autenticación: secreto Bearer).
import { createClient } from "npm:@supabase/supabase-js@2";
import { manejar } from "./manejador.ts";

Deno.serve((req) =>
  manejar(req, {
    entorno: (nombre) => Deno.env.get(nombre),
    llamarRpc: async (reporteId, texto, estado) => {
      const url = Deno.env.get("SUPABASE_URL");
      const clave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!url || !clave) throw new Error("Falta la configuración de Supabase.");
      const cliente = createClient(url, clave, { auth: { persistSession: false } });
      // Sin estado, la llamada de dos argumentos de siempre (vale con el SQL antiguo y con el nuevo).
      const { data, error } = await cliente.rpc(
        "escribir_mensaje_reporte_control_center",
        estado
          ? { p_reporte_id: reporteId, p_texto: texto, p_estado: estado }
          : { p_reporte_id: reporteId, p_texto: texto },
      );
      return { data: (data as string | null) ?? null, error: error ? { code: error.code } : null };
    },
    reabrirReporte: async (reporteId) => {
      const url = Deno.env.get("SUPABASE_URL");
      const clave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!url || !clave) throw new Error("Falta la configuración de Supabase.");
      const cliente = createClient(url, clave, { auth: { persistSession: false } });
      const { error } = await cliente.rpc("reabrir_reporte_control_center", {
        p_reporte_id: reporteId,
      });
      return { error: error ? { code: error.code } : null };
    },
    cerrarReporte: async (reporteId) => {
      const url = Deno.env.get("SUPABASE_URL");
      const clave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!url || !clave) throw new Error("Falta la configuración de Supabase.");
      const cliente = createClient(url, clave, { auth: { persistSession: false } });
      const { error } = await cliente.rpc("cerrar_reporte_control_center", {
        p_reporte_id: reporteId,
      });
      return { error: error ? { code: error.code } : null };
    },
  }),
);
