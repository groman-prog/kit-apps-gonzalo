// Copia diaria de las apps en Scaleway, común (GRL-832; a la caja común el 10 dic 2026):
// `import { … } from "kit-apps-gonzalo/copias"`. Una llamada hace la copia entera (si se corta, la siguiente
// sigue donde se quedó), con reintentos de espera creciente (5, 10, 20 y 40 minutos). Cada app pone su nombre, su conexión a la base
// (`Fuente`, `Registro`, `Progreso`), la ruta `/api/public/copia-diaria` y su tarea programada
// propia (plantillas/copias/tarea-propia.sql). Guía: `docs/copias.md`.
export * from "./copia.js";
export * from "./cifrado.js";
export * from "./s3.js";
export * from "./reintentos.js";
export * from "./ruta.js";
export { progresoEnMemoria } from "./progreso-memoria.js";
