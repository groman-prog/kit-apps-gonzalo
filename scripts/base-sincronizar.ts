// «base sincronizar» (GRL-929): copia a una app lo común del kit (lista en base/comunes.json).
//   bun <kit>/scripts/base-sincronizar.ts <carpeta de la app>
// Solo escribe los archivos que no estén iguales al kit, y dice cuáles. No hace commit ni PR.
import { fileURLToPath } from "node:url"
import { manifiestoDelKit, sincronizar } from "./base-comunes"

const kit = fileURLToPath(new URL("..", import.meta.url))
const app = process.argv[2] ?? "."
const cambiados = sincronizar(app, kit, manifiestoDelKit(kit))
if (cambiados.length === 0) console.log("Lo común ya estaba al día.")
else for (const c of cambiados) console.log(`Puesto al día: ${c}`)
