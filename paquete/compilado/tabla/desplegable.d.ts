import { type ReactNode, type RefObject } from "react";
export declare const claseBoton = "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-sm max-sm:h-11 max-sm:min-w-11 text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 aria-expanded:bg-muted";
export declare const claseBotonActivo = "border-ring";
export declare const claseBotonPlano = "inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 text-sm max-sm:h-11 max-sm:min-w-11 text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40";
export declare const claseCampo = "h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring max-sm:h-11 max-sm:text-base";
export declare function useDesplegable(): {
    abierto: boolean;
    setAbierto: import("react").Dispatch<import("react").SetStateAction<boolean>>;
    boton: RefObject<HTMLButtonElement | null>;
    cerrar: (devolverFoco?: boolean) => void;
};
export declare function Desplegable({ abierto, ancla, alCerrar, titulo, ancho, children, }: {
    abierto: boolean;
    ancla: RefObject<HTMLElement | null>;
    alCerrar: (devolverFoco?: boolean) => void;
    titulo: string;
    ancho?: number;
    children: ReactNode;
}): import("react").ReactPortal | null;
