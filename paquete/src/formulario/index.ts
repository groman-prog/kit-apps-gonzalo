// Formulario común (GRL-837): `import { useFormulario, Campo, BotonGuardar } from "kit-apps-gonzalo/formulario"`.
export {
  AvisoCambiosSinGuardar,
  BotonGuardar,
  Campo,
  DialogoAviso,
  ErrorGuardar,
  TEXTOS_GUARDAR,
  claseControl,
  useAvisoAlCerrar,
  useFormulario,
  type EstadoGuardado,
  type Formulario,
  type OpcionesFormulario,
  type PropsControl,
} from "./formulario.js"
export { correoValido, erroresVisibles, hayErrores, iguales, numeroEntre, obligatorio, primerError, type Comprobar, type Errores } from "./logica.js"
export { formatoFecha, formatoFechaCorta, formatoImporte, formatoMomento, formatoNumero, leerFecha, leerNumero } from "../formato.js"
