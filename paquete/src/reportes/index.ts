// «Reportar un problema», común (GRL-740; a la caja común en GRL-931): `import { … } from "kit-apps-gonzalo/reportes"`.
// La pantalla (cajón y lista) está en el molde: `plantillas/molde/src/components/reportar.tsx` y `src/routes/reportes.tsx`.
export * from "./logica.js"
export {
  CLAVE_REPORTES,
  crearConsultasReportes,
  type ClienteReportes,
  type ConsultasReportes,
  type NuevoReporte,
} from "./consultas.js"
export { formatoMomento } from "../formato.js"
// Franja «Tienes una respuesta a tu reporte» (GRL-1051).
export * from "./franja.js"
export { AvisoRespuestaReporte, type PropsAvisoRespuestaReporte, type PropsEnlaceRespuesta } from "./aviso-respuesta.js"
