// Agentes de IA comunes a las apps (GRL-950): `import { … } from "kit-apps-gonzalo/agentes"`. Solo en el servidor.
export {
  AUTONOMIAS,
  CABECERA_INSTRUCCIONES,
  componerSistema,
  configEfectiva,
  costeMicros,
  leerConfig,
  mensajeDeParada,
  puedeEjecutar,
  TIEMPO_MAXIMO_MS,
  TIEMPO_MINIMO_MS,
  type Autonomia,
  type ConfigAgente,
  type ConfigEfectiva,
  type MotivoParada,
  type PorDefecto,
} from "./logica.js"
export { ErrorPasarela, llamarPasarela, PASARELA, type Herramienta, type MotivoPasarela } from "./pasarela.js"
export { TIPOS, type ClaveTipo, type TipoAgente } from "./tipos.js"
export {
  crearAgentes,
  definirAgente,
  type ClienteAgentes,
  type DefinicionAgente,
  type Origen,
  type Quien,
  type Resultado,
} from "./agente.js"
