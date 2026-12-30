// GRL-1194 · La función del molde no importa el paquete, así que lleva su propia copia de la lista de modelos (GRL-1097).
// Se compara aquí porque solo en el kit están las dos: en una app nueva, la carpeta del paquete no existe.
import { describe, expect, it } from "vitest"
import * as paquete from "../paquete/src/agentes/logica"
import * as molde from "../plantillas/molde/supabase/functions/agentes-control-center/manejador"

describe("agentes-control-center del molde", () => {
  it("la lista de modelos es la misma que la del paquete", () => {
    expect(molde.PREFIJOS_MODELO_AGENTES).toEqual([...paquete.PREFIJOS_MODELO_AGENTES])
    const modelos = ["openai/gpt-6-luna", "openai/gpt-5.6-sol", "google/gemini-3.8-flash", "google/gemini-3-pro-image", "x"]
    for (const m of modelos) expect(molde.modeloAdmiteHerramientas(m), m).toBe(paquete.modeloAdmiteHerramientas(m))
  })
})
