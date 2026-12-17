export declare const MAX_COMENTARIO_PANTALLA = 2000;
export declare const TEXTOS_COMENTAR: {
    readonly boton: "Comentar la propuesta";
    readonly cambiar: "Cambiar el comentario";
    readonly titulo: "Comentar la propuesta de la IA";
    readonly tituloPedir: "¿Qué estaba mal en la propuesta?";
    readonly ayudaPedir: "Si puedes, cuéntalo: así la IA acierta la próxima vez. Sin nombres de personas. Puedes cerrar sin escribir.";
    readonly cerrarPedir: "Ahora no";
    readonly etiqueta: "Comentario";
    readonly ayuda: "Qué ha fallado o qué debería tener en cuenta la próxima vez. Sin nombres de personas.";
    readonly guardar: "Guardar comentario";
    readonly quitar: "Quitar comentario";
    readonly cancelar: "Cancelar";
    readonly guardado: "Comentario:";
};
/**
 * Si hay que abrir solo el recuadro (GRL-1089): cuando la persona acaba de corregir o rechazar la propuesta
 * (`pedir` pasa a verdadero) y aún no hay comentario. No obliga: se puede cerrar sin escribir.
 */
export declare function abrirAlPedir(antes: boolean, ahora: boolean, comentario: string): boolean;
/** El comentario tal como se guarda: sin espacios en los bordes; vacío es «sin comentario». */
export declare function limpiarComentario(texto: string): string;
/** El error que se enseña bajo el campo, o null si se puede guardar. */
export declare function errorComentario(texto: string): string | null;
/** El comentario en una línea, para enseñarlo junto al botón. */
export declare function resumenComentario(texto: string, largo?: number): string;
