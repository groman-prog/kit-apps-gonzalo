export type PropsComentarPropuesta = {
    /** El comentario guardado ("" si no hay). */
    valor: string;
    alCambiar: (comentario: string) => void;
    disabled?: boolean;
    className?: string;
};
export declare function ComentarPropuesta({ valor, alCambiar, disabled, className }: PropsComentarPropuesta): import("react").JSX.Element;
