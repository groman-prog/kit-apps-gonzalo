// Captura de fallos en el servidor (GRL-828): la hace el kit desde GRL-929 con la clave de servicio de esta app.
// Este archivo lo copia el kit (base/comunes.json): no lo cambies aquí, cámbialo en kit-apps-gonzalo.
import { crearApuntadorServidor, type ClienteFallos } from "kit-apps-gonzalo/fallos";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const apuntarFalloServidor = crearApuntadorServidor(
  supabaseAdmin as unknown as ClienteFallos,
);
