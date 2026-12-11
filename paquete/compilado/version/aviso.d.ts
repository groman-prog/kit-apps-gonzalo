export type LeerHtml = (direccion: string) => Promise<string>;
/** Pide el HTML publicado sin caché. */
export declare const leerHtmlPublicado: LeerHtml;
export type OpcionesVersionNueva = {
    /** Página que se pide para leer la versión. Por defecto, la portada. */
    direccion?: string;
    /** Cada cuánto se mira con la pestaña a la vista. Por defecto, 5 minutos. */
    cadaMs?: number;
    /** Para las pruebas. */
    leer?: LeerHtml;
};
/** `true` cuando el servidor ya sirve una versión distinta de la que tiene abierta el navegador. */
export declare function useVersionNueva({ direccion, cadaMs, leer }?: OpcionesVersionNueva): boolean;
export type PropsAvisoVersionNueva = OpcionesVersionNueva & {
    className?: string;
    /** Solo para pruebas y capturas: enseña el aviso sin mirar el servidor. */
    forzar?: boolean;
    /** Por defecto, recarga la página. */
    alRecargar?: () => void;
};
/** Aviso fijo abajo a la derecha (abajo a lo ancho en el móvil). No tapa el trabajo ni se va solo. */
export declare function AvisoVersionNueva({ className, forzar, alRecargar, ...opciones }: PropsAvisoVersionNueva): import("react").JSX.Element | null;
type VentanaRecarga = Pick<Window, "addEventListener"> & {
    location: {
        reload: () => void;
    };
    sessionStorage: Pick<Storage, "getItem" | "setItem">;
};
/**
 * Si el fallo es de un trozo de la app que ya no existe (justo después de publicar), recarga una sola vez y
 * devuelve `true`. Si ya recargó hace poco, devuelve `false` y deja que la app enseñe su error y el aviso.
 * La pantalla de error de la app puede llamarla con el error que recibe.
 */
export declare function recargarSiTrozoQueNoCarga(error: unknown, dondeEstoy?: () => VentanaRecarga | undefined): boolean;
/** Escucha los trozos que no cargan (aviso de Vite y promesas sin atrapar). Se llama una vez, desde __root.tsx. */
export declare function instalarRecargaPorTrozo(dondeEstoy?: () => VentanaRecarga | undefined): void;
export {};
