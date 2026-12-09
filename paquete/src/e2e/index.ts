// Ayudas de pruebas del kit (GRL-929). Solo para e2e/: nunca se importa desde src/.
export { consultar, cumple, type Fila } from "./consulta.js"
export {
  crearSesionDeMentira,
  entrarConSesionDeMentira,
  pareceSupabase,
  USUARIO_DE_MENTIRA,
  type OpcionesSesion,
  type Peticion,
  type UsuarioDeMentira,
} from "./sesion-de-mentira.js"
export { ANCHOS_DE_CAPTURA, capturar, type OpcionesCaptura } from "./capturas.js"
