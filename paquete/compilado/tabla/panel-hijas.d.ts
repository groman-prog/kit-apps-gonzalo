import { type ReactNode } from "react";
export type CampoHija = {
    id: string;
    titulo: string;
    derecha: boolean;
    contenido: ReactNode;
};
export declare function PanelHijas({ titulo, hijas, alCerrar, }: {
    /** «Líneas de PED-0042». */
    titulo: string;
    /** `alAbrir`: el nombre de la hija es un botón que cierra el panel y abre su detalle. */
    hijas: {
        id: string;
        nombre: ReactNode;
        campos: CampoHija[];
        alAbrir?: () => void;
    }[];
    alCerrar: () => void;
}): import("react").ReactPortal | null;
