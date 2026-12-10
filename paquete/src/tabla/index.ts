// Tabla común (GRL-837): `import { Tabla } from "kit-apps-gonzalo/tabla"`.
export { Tabla, formatoCelda, type ColumnaTabla, type TablaProps } from "./tabla.js"
export { CabeceraPantalla } from "./cabecera-pantalla.js"
export { crearXlsx, descargarXlsx, nombreArchivo, type HojaExcel } from "./excel.js"
export { celdaCsv, crearCsv, descargarCsv, nombreArchivoCsv, SEPARADOR_CSV, type HojaCsv } from "./csv.js"
export { hojaDeLaVista, type HojaVista } from "./exportar.js"
export { almacenNavegador, clavePreferencia, leerPreferencia, type AlmacenPreferencias, type PreferenciaTabla } from "./preferencias.js"
export type { ColumnaLogica, EstadoColumnas, EstadoVista, FiltroColumna, TipoColumna, ValorCelda } from "./logica.js"
