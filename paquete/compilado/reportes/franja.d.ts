import { type Reporte } from "./logica.js";
/** Algo sin leer: su id (el que se oculta) y el reporte al que lleva. */
export interface PendienteRespuesta {
    id: string;
    reporteId: string | null;
}
/** Qué decir y adónde llevar. */
export interface FranjaRespuestas {
    texto: string;
    boton: string;
    /** Con un solo reporte, su id (la franja abre su hilo); con varios, null (lleva a la lista). */
    reporteId: string | null;
    /** Cuántos reportes tienen respuesta sin leer. */
    reportes: number;
    /** Lo que se oculta con la X. */
    ids: string[];
}
/** Textos de la franja, con la clave en español (`{n}`, el número de reportes) para las apps con varios idiomas. */
export declare const TEXTOS_FRANJA: {
    readonly uno: "Tienes una respuesta a tu reporte";
    readonly varios: "Tienes respuestas en {n} reportes";
    readonly verUno: "Ver respuesta";
    readonly verVarios: "Ver mis reportes";
    readonly ocultar: "Ocultar aviso";
};
/** Un aviso de la tabla `notificacion` tal como lo lee la app. */
export interface AvisoSinLeer {
    id: string;
    tipo: string;
    reporte_id: string | null;
}
/** Apps con tabla `notificacion`: los avisos de respuesta a reportes propios (no los de administración). */
export declare function pendientesDeAvisos(avisos: readonly AvisoSinLeer[]): PendienteRespuesta[];
/**
 * Apps sin tabla `notificacion`: los reportes con algo nuestro sin contestar. El id lleva la hora de la última
 * novedad, así una respuesta nueva vuelve a sacar la franja aunque la anterior se ocultara.
 */
export declare function pendientesDeReportes(reportes: readonly Reporte[]): PendienteRespuesta[];
/**
 * Con un solo reporte, «Tienes una respuesta a tu reporte» y «Ver respuesta», que abre su hilo; con varios,
 * «Tienes respuestas en N reportes» y «Ver mis reportes». Lo ocultado no cuenta. Sin nada, null.
 */
export declare function franjaDeRespuestas(pendientes: readonly PendienteRespuesta[], ocultos: ReadonlySet<string>): FranjaRespuestas | null;
/** Lo mínimo de `sessionStorage` o `localStorage`. */
export interface Almacen {
    getItem: (clave: string) => string | null;
    setItem: (clave: string, valor: string) => void;
}
/** Lee la lista de ids guardada; si no hay o está rota, vacía. */
export declare function leerIds(almacen: Almacen | null | undefined, clave: string): Set<string>;
/** Añade ids a la lista guardada y devuelve la lista nueva. Si no se puede guardar, la devuelve igual. */
export declare function guardarIds(almacen: Almacen | null | undefined, clave: string, actuales: ReadonlySet<string>, nuevos: readonly string[]): Set<string>;
