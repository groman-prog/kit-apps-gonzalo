export type PropsComentarPropuesta = {
    /** El comentario guardado ("" si no hay). */
    valor: string;
    alCambiar: (comentario: string) => void;
    disabled?: boolean;
    className?: string;
    /**
     * Verdadero cuando la persona ha corregido o rechazado la propuesta (GRL-1089). Al pasar a verdadero, si no hay
     * comentario, el recuadro se abre solo y pregunta qué estaba mal. No obliga: se cierra con «Ahora no».
     */
    pedir?: boolean;
};
export declare function ComentarPropuesta({ valor, alCambiar, disabled, className, pedir }: PropsComentarPropuesta): import("react").JSX.Element;
