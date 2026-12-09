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
