import { type JwkRsa } from "./cifrado.js";
import { type Almacen } from "./s3.js";
/** Un archivo mayor que esto no se copia (cabe entero en memoria al cifrarlo) y queda anotado como fallido. */
export declare const MAX_BYTES_ARCHIVO: number;
/** Archivos nuevos por llamada: el resto queda pendiente y entra en la llamada siguiente. */
export declare const MAX_ARCHIVOS_NUEVOS = 200;
/** Lo que espera la tarea programada propia la respuesta (`timeout_milliseconds` de la plantilla SQL). */
export declare const ESPERA_TAREA_MS: number;
/** Tiempo de trabajo de cada llamada: la copia tarda menos de un minuto; deja margen hasta `ESPERA_TAREA_MS`. */
export declare const PLAZO_TANDA_MS: number;
/** Tablas que nunca entran: guardan el hash de una clave o son el propio registro de copias. */
export declare const TABLAS_EXCLUIDAS: Set<string>;
/** Columnas con nombre de secreto: se quitan de cualquier tabla y se anota cuáles en el manifiesto. */
export declare const COLUMNA_SECRETA: RegExp;
export declare function esTablaCopiable(nombre: string): boolean;
export interface ArchivoOrigen {
    bucket: string;
    nombre: string;
    /** Huella que da el almacenamiento (eTag): si cambia el archivo, cambia. */
    huella: string;
    tamano: number;
}
export interface ArchivoCopiado {
    bucket: string;
    nombre: string;
    huella: string;
    /** Clave del objeto en Scaleway (`archivos/<app>/<sha256>.enc`). */
    clave: string;
}
export interface Fuente {
    tablas(): Promise<string[]>;
    /** Filas de una tabla, de página en página, en un orden estable. */
    filas(tabla: string): AsyncIterable<Record<string, unknown>[]>;
    archivos(): Promise<ArchivoOrigen[]>;
    descargar(a: ArchivoOrigen): Promise<Uint8Array>;
}
export interface Registro {
    archivosCopiados(): Promise<ArchivoCopiado[]>;
    anotarArchivo(a: ArchivoCopiado): Promise<void>;
    anotarCopia(r: ResumenCopia): Promise<void>;
}
/** Una tabla ya subida hoy: lo que necesita el manifiesto. */
export interface TablaHecha {
    tabla: string;
    filas: number;
    objeto: string;
    sha256: string;
    /** Columnas con nombre de secreto que se quitaron de esta tabla. */
    omitidas: string[];
    /** Objetos subidos por esta tabla (dos el día 1: diaria y mensual). */
    objetos: number;
}
/** Lo hecho hoy en tandas anteriores. Cada app lo guarda en su tabla `copias_progreso` (fecha, clave, datos). */
export interface Progreso {
    tablasHechas(fecha: string): Promise<TablaHecha[]>;
    anotarTabla(fecha: string, t: TablaHecha): Promise<void>;
    /** Suma los archivos nuevos y objetos subidos en una tanda (para el resumen del día). */
    sumarArchivos(fecha: string, nuevos: number, objetos: number): Promise<{
        nuevos: number;
        objetos: number;
    }>;
}
export interface ResumenCopia {
    fecha: string;
    tablas: number;
    filas: number;
    archivos_nuevos: number;
    archivos_pendientes: number;
    archivos_fallidos: number;
    mensual: boolean;
    objetos_subidos: number;
}
export interface Dependencias {
    /** Nombre corto de la app en las rutas de Scaleway: `terrats`, `cse`… */
    app: string;
    fuente: Fuente;
    registro: Registro;
    progreso: Progreso;
    almacen: Almacen;
    llavePublica: JwkRsa;
    ahora: () => Date;
    /** Valores de claves y secretos del entorno: si alguno aparece en lo que se va a subir, se aborta. */
    valoresSecretos: string[];
    /** Cuánto puede trabajar esta tanda. Sin valor, `PLAZO_TANDA_MS`; `Infinity` para hacerlo todo de una vez. */
    plazoMs?: number;
    /** Tablas propias de la app que tampoco entran. */
    tablasExcluidas?: string[];
}
export type ResultadoTanda = {
    completa: true;
    resumen: ResumenCopia;
} | {
    completa: false;
    fecha: string;
    tablas_hechas: number;
    tablas_quedan: number;
    archivos_nuevos: number;
};
/** Fecha de hoy en Madrid, AAAA-MM-DD. */
export declare function fechaMadrid(ahora: Date): string;
export declare const rutaDiaria: (app: string, fecha: string, nombre: string) => string;
export declare const rutaMensual: (app: string, fecha: string, nombre: string) => string;
export declare const claveArchivo: (app: string, huellaContenido: string) => string;
/** Hace una tanda de la copia de hoy: sigue donde se quedó la anterior y termina si le da tiempo. */
export declare function ejecutarTanda(d: Dependencias): Promise<ResultadoTanda>;
/** La copia entera de una vez (sin plazo). La usan las pruebas y una copia a mano desde fuera de Lovable. */
export declare function ejecutarCopia(d: Dependencias): Promise<ResumenCopia>;
