/** Cada cuánto se mira si hay versión nueva con la pestaña a la vista. */
export declare const CADA_CUANTO_MS: number;
/** Al volver a la pestaña, se mira solo si la última vez fue hace más de esto. */
export declare const MINIMO_ENTRE_COMPROBACIONES_MS: number;
/** Tras recargar por un trozo que no carga, no se vuelve a recargar sola hasta pasado este tiempo. */
export declare const VENTANA_RECARGA_MS: number;
export declare const TEXTOS_VERSION: {
    readonly aviso: "Hay una versión nueva de la app. Recarga para usarla.";
    readonly recargar: "Recargar";
};
/**
 * Huella de la versión que sirve un HTML: el commit (si lo trae) y las direcciones de los archivos de la app,
 * ordenadas y sin repetir. `null` si no hay nada con huella (por ejemplo, en el servidor de desarrollo).
 */
export declare function huellaVersion(html: string): string | null;
/** Hay versión nueva solo si se conocen las dos huellas y son distintas. */
export declare function hayVersionNueva(cargada: string | null, publicada: string | null): boolean;
/** Si toca mirar otra vez: nunca se ha mirado, o la última vez fue hace al menos `minimo`. */
export declare function tocaComprobar(ultima: number | null, ahora: number, minimo?: number): boolean;
/** Si el fallo es de un trozo de la app que ya no existe (pasa justo después de publicar). */
export declare function esTrozoQueNoCarga(error: unknown): boolean;
/** Recarga sola solo una vez: si ya lo hizo hace menos de `ventana`, deja que salga el aviso. */
export declare function puedeRecargarSola(ultimaRecarga: number | null, ahora: number, ventana?: number): boolean;
/** Con versión nueva, si nadie toca la app en este tiempo, se recarga sola (Gonzalo, 11 dic 2026: 60 minutos). */
export declare const INACTIVIDAD_PARA_RECARGAR_MS: number;
/**
 * Recarga sola por inactividad solo si hay versión nueva, nadie ha tocado la app en `minimo` y no hay trabajo a
 * medias (un formulario con cambios, un diálogo abierto o el cursor en un campo).
 */
export declare function tocaRecargarPorInactividad({ hayNueva, ultimaActividad, ahora, hayTrabajoAMedias, minimo, }: {
    hayNueva: boolean;
    ultimaActividad: number;
    ahora: number;
    hayTrabajoAMedias: boolean;
    minimo?: number | null;
}): boolean;
