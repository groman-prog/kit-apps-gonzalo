// Pantalla de los agentes de IA, común a las apps (GRL-1012): `import { ComentarPropuesta } from "kit-apps-gonzalo/agentes-pantalla"`.
// La parte de servidor (ejecutar, registrarDecision) está en kit-apps-gonzalo/agentes.
export { ComentarPropuesta, type PropsComentarPropuesta } from "./comentar.js"
export {
  MAX_COMENTARIO_PANTALLA,
  TEXTOS_COMENTAR,
  abrirAlPedir,
  errorComentario,
  limpiarComentario,
  resumenComentario,
} from "./logica.js"
