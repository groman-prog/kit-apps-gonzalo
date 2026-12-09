// Fallos de la app, comunes a las cuatro (GRL-828; al kit en GRL-929): `import { … } from "kit-apps-gonzalo/fallos"`.
export {
  crearApuntador,
  debeIgnorarse,
  esFalloDeServidor,
  LARGO_MENSAJE,
  MAX_FALLOS_POR_CARGA,
  mensajeDeFallo,
  sinHacerEsperar,
  type Apuntador,
} from "./logica.js"
export { crearApuntadorServidor, crearCapturaFallos, type ClienteFallos, type ClienteFallosPantalla } from "./captura.js"
