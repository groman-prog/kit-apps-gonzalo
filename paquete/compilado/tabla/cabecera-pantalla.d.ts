import { type ReactNode } from "react";
/** Atributos `data-…` que la app necesita en un control (para sus pruebas). */
export type AtributosDatos = {
    [clave: `data-${string}`]: string | number | boolean | undefined;
};
export type PestanaPantalla = {
    id: string;
    titulo: string;
    /** Número junto al nombre. Con 0 o sin él, no sale. */
    contador?: number | null;
    /** Lo que dice el contador a quien usa lector de pantalla: «3 pendientes de revisar». */
    textoContador?: string;
    atributos?: AtributosDatos;
};
export type AccionPantalla = {
    titulo: string;
    alPulsar: () => void;
    /** Por defecto, el botón principal lleva «+». `null`: sin icono (no crea nada). */
    icono?: ReactNode;
    deshabilitada?: boolean;
    /** Por qué no se puede pulsar o qué hace. */
    ayuda?: string;
    atributos?: AtributosDatos;
};
export type CabeceraPantallaProps = {
    /** El nombre de la pantalla. Con pestañas no se ve (ya lo dice el menú), pero lo lee el lector de pantalla. */
    titulo: string;
    pestanas?: readonly PestanaPantalla[];
    activa?: string;
    alCambiarPestana?: (id: string) => void;
    /** Leyenda y explicaciones: salen al pulsar la «i». */
    info?: ReactNode;
    tituloInfo?: string;
    /** Lo que se usa poco: menú «…». */
    masAcciones?: readonly AccionPantalla[];
    /** El único botón amarillo de la pantalla, el último a la derecha. */
    principal?: AccionPantalla;
    /** Línea del medio: lo propio de la pantalla. Como mucho una; en el móvil se desliza de lado. */
    medio?: ReactNode;
    /**
     * Selector del sitio de la barra del móvil («Menú» y el nombre) donde se ponen los botones por debajo de 768 px. Si no
     * está en la página, los botones se quedan en la cabecera.
     */
    ranuraMovil?: string;
    /** Botones propios (forma de antes de la 1.9.0). */
    children?: ReactNode;
    className?: string;
};
export declare function CabeceraPantalla({ titulo, pestanas, activa, alCambiarPestana, info, tituloInfo, masAcciones, principal, medio, ranuraMovil, children, className, }: CabeceraPantallaProps): import("react").JSX.Element;
export type ContadorPantalla<Id extends string = string> = {
    id: Id;
    titulo: string;
    valor: number;
    icono?: ReactNode;
    ayuda?: string;
    /** El número en rojo o en color de aviso, con la clase de la app. */
    claseValor?: string;
    atributos?: AtributosDatos;
};
/** Contadores de la línea del medio: dicen cuántos hay y, al pulsar, dejan solo esos. Pulsar otra vez los quita. */
export declare function ContadoresPantalla<Id extends string>({ etiqueta, contadores, activo, alCambiar, atributos, }: {
    etiqueta: string;
    contadores: readonly ContadorPantalla<Id>[];
    activo: Id | null;
    alCambiar: (id: Id | null) => void;
    atributos?: AtributosDatos;
}): import("react").JSX.Element;
/** «Ver» con una sola respuesta (Pendientes, Verificados, Todos…). Va en `acciones` de la tabla. */
export declare function SelectorVer<Id extends string>({ etiqueta, valor, opciones, alCambiar, atributos, }: {
    etiqueta?: string;
    valor: Id;
    opciones: readonly {
        id: Id;
        titulo: string;
    }[];
    alCambiar: (id: Id) => void;
    atributos?: AtributosDatos;
}): import("react").JSX.Element;
export type OpcionVer = {
    id: string;
    titulo: string;
    marcada: boolean;
    alCambiar: (marcada: boolean) => void;
    atributos?: AtributosDatos;
};
/** «Ver» con varias respuestas que se suman (también los anulados, solo los no servidos…). Va en `acciones` de la tabla. */
export declare function MenuVer({ opciones, etiqueta }: {
    opciones: readonly OpcionVer[];
    etiqueta?: string;
}): import("react").JSX.Element | null;
