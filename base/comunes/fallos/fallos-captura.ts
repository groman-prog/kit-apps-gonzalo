// Captura de fallos en la pantalla (GRL-828): la hace el kit desde GRL-929 con el cliente de esta app.
// Este archivo lo copia el kit (base/comunes.json): no lo cambies aquí, cámbialo en kit-apps-gonzalo.
import { crearCapturaFallos, type ClienteFallosPantalla } from "kit-apps-gonzalo/fallos";

import { supabase } from "@/integrations/supabase/client";

// apuntar_fallo aún no está en los tipos que genera Lovable: el kit la llama sin tipos.
export const { apuntarFalloPantalla, instalarCapturaFallos } = crearCapturaFallos(
  supabase as unknown as ClienteFallosPantalla,
);
