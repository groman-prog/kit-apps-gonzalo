// Tabla común (GRL-837): `import { Tabla } from "kit-apps-gonzalo/tabla"`.
export { PASO_NIVEL, Tabla, formatoCelda, type ColumnaTabla, type FilasHijas, type TablaProps } from "./tabla.js"
export {
  CabeceraPantalla,
  ContadoresPantalla,
  MenuVer,
  SelectorVer,
  type AccionPantalla,
  type AtributosDatos,
  type CabeceraPantallaProps,
  type ContadorPantalla,
  type OpcionVer,
  type PestanaPantalla,
} from "./cabecera-pantalla.js"
export { crearXlsx, descargarXlsx, nombreArchivo, type HojaExcel } from "./excel.js"
export { celdaCsv, crearCsv, descargarCsv, nombreArchivoCsv, SEPARADOR_CSV, type HojaCsv } from "./csv.js"
export { hojaDeLaVista, type HojaVista } from "./exportar.js"
export { almacenNavegador, clavePreferencia, leerPreferencia, type AlmacenPreferencias, type PreferenciaTabla } from "./preferencias.js"
export type { ColumnaLogica, EstadoColumnas, EstadoVista, FiltroColumna, TipoColumna, ValorCelda } from "./logica.js"
