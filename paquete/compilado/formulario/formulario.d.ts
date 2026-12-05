import { type FormEvent, type ReactNode } from "react";
import { type Comprobar, type Errores } from "./logica.js";
export type EstadoGuardado = "quieto" | "guardando" | "guardado" | "error";
export type OpcionesFormulario<V> = {
    /** Valores de partida (los guardados). Si cambian desde fuera y no hay cambios sin guardar, se recargan. */
    iniciales: V;
    comprobar?: Comprobar<V>;
    /** Guarda. Si lanza, el formulario no pierde lo escrito y enseña `mensajeError`. */
    alGuardar: (valores: V) => Promise<void> | void;
    /** Tras guardar, lo guardado pasa a ser el punto de partida (por defecto, sí). */
    reiniciarAlGuardar?: boolean;
};
export type Formulario<V> = {
    valores: V;
    errores: Errores<V>;
    estado: EstadoGuardado;
    hayCambios: boolean;
    mensajeError: string | null;
    cambiar: <K extends keyof V & string>(campo: K, valor: V[K]) => void;
    /** Al salir del campo se comprueba (FO5). */
    salir: (campo: keyof V & string) => void;
    enviar: (e?: FormEvent) => Promise<boolean>;
    descartar: () => void;
    /** Props para el `<form>`: `noValidate`, `onSubmit` y la referencia para llevar el foco al primer error. */
    propsFormulario: {
        ref: (el: HTMLFormElement | null) => void;
        noValidate: true;
        onSubmit: (e: FormEvent) => void;
    };
};
export declare function useFormulario<V extends Record<string, unknown>>({ iniciales, comprobar, alGuardar, reiniciarAlGuardar }: OpcionesFormulario<V>): Formulario<V>;
export type PropsControl = {
    id: string;
    name: string;
    "aria-invalid": boolean | undefined;
    "aria-describedby": string | undefined;
    required: boolean | undefined;
};
export declare function Campo({ nombre, etiqueta, ayuda, error, opcional, obligatorio, className, children, }: {
    /** Nombre del campo en los valores. Sirve para llevar el foco al primer error. */
    nombre: string;
    etiqueta: ReactNode;
    ayuda?: ReactNode;
    error?: string;
    /** Muestra «(opcional)» junto a la etiqueta (FO3). */
    opcional?: boolean;
    obligatorio?: boolean;
    className?: string;
    children: (props: PropsControl) => ReactNode;
}): import("react").JSX.Element;
/** Clase de un campo nativo con las medidas comunes: 32 px en escritorio, 44 px y texto de 16 px en el móvil (FO7). */
export declare const claseControl = "h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50 max-sm:h-11 max-sm:text-base";
export declare const TEXTOS_GUARDAR: Record<EstadoGuardado, string>;
export declare function BotonGuardar({ estado, hayCambios, etiqueta, className, }: {
    estado: EstadoGuardado;
    /** Sin cambios, el botón está desactivado (FO8). */
    hayCambios: boolean;
    /** Para un alta, por ejemplo «Crear obra». Guardando y guardado no cambian. */
    etiqueta?: string;
    className?: string;
}): import("react").JSX.Element;
/** Error al guardar, debajo del botón y con lo escrito intacto. */
export declare function ErrorGuardar({ mensaje }: {
    mensaje: string | null;
}): import("react").JSX.Element | null;
/** Pide confirmación al cerrar la pestaña con cambios sin guardar (el aviso del navegador no admite texto propio). */
export declare function useAvisoAlCerrar(hayCambios: boolean): void;
export declare function DialogoAviso({ abierto, titulo, texto, confirmar, cancelar, peligro, alConfirmar, alCancelar, }: {
    abierto: boolean;
    /** Dice lo mismo que el botón que lo abre (FO13). */
    titulo: string;
    texto?: ReactNode;
    confirmar: string;
    cancelar?: string;
    peligro?: boolean;
    alConfirmar: () => void;
    alCancelar: () => void;
}): import("react").ReactPortal | null;
/** El aviso de «Tienes cambios sin guardar», con sus textos fijos (FO8). */
export declare function AvisoCambiosSinGuardar({ abierto, alSeguir, alSalir }: {
    abierto: boolean;
    alSeguir: () => void;
    alSalir: () => void;
}): import("react").JSX.Element;
