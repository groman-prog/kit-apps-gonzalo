export type TipoReporte = "fallo" | "mejora";
export type EstadoReporte = "nuevo" | "en_curso" | "resuelto" | "denegado" | "cerrado";
export type AutorMensaje = "autor" | "admin";
export interface MensajeReporte {
    id: string;
    de: AutorMensaje;
    texto: string;
    creado: string;
}
export interface Reporte {
    id: string;
    tipo: TipoReporte;
    texto: string;
    pantalla: string | null;
    estado: EstadoReporte;
    respuesta: string | null;
    respondidoEn: string | null;
    creado: string;
    mensajes: MensajeReporte[];
}
export declare const LONGITUD_MAXIMA_TEXTO = 4000;
export declare const ETIQUETA_TIPO: Record<TipoReporte, string>;
/** Lo que ve quien hizo el reporte. */
export declare const ETIQUETA_ESTADO_REPORTE: Record<EstadoReporte, string>;
/** Frase que acompaña a la respuesta oficial. */
export declare const FRASE_RESPUESTA: Partial<Record<EstadoReporte, string>>;
/** Sigue abierto mientras no tenga respuesta oficial ni esté cerrado. */
export declare function estaAbierto(estado: EstadoReporte): boolean;
/** Devuelve el error que se enseña bajo el campo, o `null` si el texto vale. */
export declare function validarTextoReporte(texto: string): string | null;
/** Devuelve el error del mensaje del hilo, o `null` si vale. */
export declare function validarMensaje(texto: string): string | null;
/** Aviso bajo el formulario: qué se guarda y qué no se debe escribir. `datos` = lo propio de la app («datos de huéspedes»). */
export declare function avisoPrivacidad(pantalla: string, datos?: string): string;
/** Pantalla desde la que se reporta: solo la ruta, sin parámetros (pueden llevar datos). */
export declare function pantallaDeRuta(ruta: string): string;
/** Navegador recortado al largo que guarda la base. */
export declare function navegadorRecortado(userAgent: string | undefined | null): string | null;
/** Lo más reciente entre el alta, la respuesta oficial y el último mensaje del hilo. */
export declare function ultimaActividad(reporte: Reporte): string;
/** Los abiertos primero; dentro de cada grupo, lo que se ha movido más reciente arriba. */
export declare function ordenarReportes(reportes: Reporte[]): Reporte[];
export type EntradaHilo = {
    clase: "reporte";
    texto: string;
    fecha: string;
} | {
    clase: "respuesta";
    texto: string;
    fecha: string;
    frase: string;
} | {
    clase: "mensaje";
    de: AutorMensaje;
    texto: string;
    fecha: string;
    id: string;
};
/**
 * Hilo completo en orden: el reporte, la respuesta oficial (si la hay) y los
 * mensajes, cada uno en su momento.
 */
export declare function hiloDeReporte(reporte: Reporte): EntradaHilo[];
/** Hay algo nuestro que la persona aún no ha contestado: la respuesta o un mensaje nuestro al final. */
export declare function tieneNovedad(reporte: Reporte): boolean;
/** Cuántos reportes tienen algo nuestro sin contestar (para el aviso del menú). */
export declare function contarNovedades(reportes: Reporte[]): number;
/** Texto para el lector de pantalla del aviso del menú. */
export declare function textoNovedadesMenu(cantidad: number): string;
/** Traduce los errores de las funciones de la base a un texto para la persona. */
export declare function mensajeErrorReporte(error: unknown, porDefecto: string): string;
export interface FilaReporteBd {
    id: string;
    tipo: string;
    texto: string;
    pantalla: string | null;
    estado: string;
    respuesta: string | null;
    respondido_en: string | null;
    creado: string;
}
export interface FilaMensajeBd {
    id: string;
    reporte_id: string;
    de: string;
    texto: string;
    creado: string;
}
/** Junta las filas de la base en reportes con su hilo, ordenados. */
export declare function aReportes(filas: FilaReporteBd[], mensajes: FilaMensajeBd[]): Reporte[];
