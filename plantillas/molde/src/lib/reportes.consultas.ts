import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CLAVE_REPORTES,
  crearConsultasReportes,
  type ClienteReportes,
  type NuevoReporte,
} from "kit-apps-gonzalo/reportes";

import { supabase } from "@/integrations/supabase/client";

/*
 * Reportes (GRL-740; molde, GRL-931): la lectura y el envío los hace el kit con el cliente de esta app.
 * Las tablas `reporte` y `reporte_mensaje` y sus funciones aún no están en los tipos que genera Lovable.
 */
const reportes = crearConsultasReportes(supabase as unknown as ClienteReportes);

export const apuntarEntrada = reportes.apuntarEntrada;
export const leerMisReportes = reportes.leerMisReportes;

export function useMisReportes() {
  return useQuery({ queryKey: CLAVE_REPORTES, queryFn: reportes.leerMisReportes });
}

export function useCrearReporte() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (nuevo: NuevoReporte) => reportes.crearReporte(nuevo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CLAVE_REPORTES }),
  });
}

export function useEscribirMensaje() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ reporteId, texto }: { reporteId: string; texto: string }) =>
      reportes.escribirMensaje(reporteId, texto),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CLAVE_REPORTES }),
  });
}
