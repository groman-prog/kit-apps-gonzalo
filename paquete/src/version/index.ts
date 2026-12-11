// Aviso de versión nueva, común a las apps (GRL-556, GRL-1003): `import { AvisoVersionNueva } from "kit-apps-gonzalo/version"`.
export {
  AvisoVersionNueva,
  hayTrabajoAMediasEnPantalla,
  instalarRecargaPorTrozo,
  leerHtmlPublicado,
  recargarSiTrozoQueNoCarga,
  useRecargaPorInactividad,
  useVersionNueva,
  type LeerHtml,
  type OpcionesVersionNueva,
  type PropsAvisoVersionNueva,
} from "./aviso.js"
export {
  CADA_CUANTO_MS,
  INACTIVIDAD_PARA_RECARGAR_MS,
  MINIMO_ENTRE_COMPROBACIONES_MS,
  TEXTOS_VERSION,
  VENTANA_RECARGA_MS,
  esTrozoQueNoCarga,
  hayVersionNueva,
  huellaVersion,
  puedeRecargarSola,
  tocaComprobar,
  tocaRecargarPorInactividad,
} from "./logica.js"
