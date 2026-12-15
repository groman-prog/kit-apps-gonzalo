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
    hijas: {
        id: string;
        nombre: ReactNode;
        campos: CampoHija[];
    }[];
    alCerrar: () => void;
}): import("react").ReactPortal | null;
