import { type ReactNode } from "react";
import { type ColumnaLogica, type EstadoVista, type ValorCelda } from "./logica.js";
import type { AlmacenPreferencias } from "./preferencias.js";
export type ColumnaTabla<F> = ColumnaLogica<F> & {
    /** Lo que se pinta en la celda. Si falta, el texto de la celda con el formato del tipo. */
    celda?: (fila: F) => ReactNode;
    /** Ancho de fábrica en px (TA1). */
    ancho?: number;
    /** Oculta de fábrica: sale en el menú «Columnas», apagada. */
    oculta?: boolean;
    /** Importancia en pantallas estrechas: 1 es la que más. Sin número, la que menos (TA21). */
    prioridad?: number;
    /** Texto del total al pie. Si falta, el número con el formato del tipo. */
    formatoTotal?: (total: number) => string;
    /**
     * GRL-1053: negativos en rojo, con el «−» delante y un icono de aviso (CO3, CO5, TI9), en las celdas y en los totales.
     * Solo en columnas de número o de importe. Si la columna tiene `celda` o `celdaTotal`, esa parte la pinta la app.
     */
    negativoEnRojo?: boolean;
    /**
     * GRL-1053: lo que se pinta en el total del pie y en los subtotales de grupo, con su color si hace falta (por ejemplo,
     * verde si es real y amarillo si es estimado). Recibe el total y las filas que suma. Si falta, `formatoTotal`.
     */
    celdaTotal?: (total: number | null, filas: readonly F[]) => ReactNode;
    /** Valor para Excel, si no es el de la celda. */
    exportar?: (fila: F) => string | number | null;
};
export type TablaProps<F> = {
    /** Nombre fijo de la tabla: con él se guarda lo que la persona cambia (TA31). No lo cambies sin motivo. */
    id: string;
    /** Nombre accesible y nombre del Excel: «Hojillas», «Fichajes»… */
    titulo: string;
    columnas: readonly ColumnaTabla<F>[];
    filas: readonly F[];
    idFila: (fila: F) => string;
    /** Dónde guardar las preferencias. Sin almacén, en el navegador. */
    almacen?: AlmacenPreferencias;
    /** Botones propios a la derecha de la barra (por ejemplo, «+ Nuevo trabajador…»). */
    acciones?: ReactNode;
    /** Pulsar una fila (o Intro sobre ella) abre su detalle (TA18). */
    alPulsarFila?: (fila: F) => void;
    seleccionada?: string | null;
    cargando?: boolean;
    error?: string | null;
    alReintentar?: () => void;
    /** Vacío de primer uso (ST4): título sin punto, una frase y el botón que crea. */
    vacio?: {
        titulo: string;
        texto?: string;
        accion?: ReactNode;
    };
    /** «hojillas», «fichajes»…: para «No hay hojillas con esos filtros» (ST5). */
    nombrePlural?: string;
    /** Carga por partes desde el servidor (TA29): hay más filas que pedir. */
    hayMas?: boolean;
    cargarMas?: () => void;
    cargandoMas?: boolean;
    /** «pantalla» llena hasta el pie de la ventana (la tabla principal); «ajustado» no pasa de una pantalla. */
    alto?: "pantalla" | "ajustado";
    /** Si falla al guardar las preferencias (no se ve en pantalla: la app puede avisar). */
    alFallarPreferencias?: (error: unknown) => void;
    /** Cómo se ve la tabla la primera vez y al pulsar «Restablecer vista» (por ejemplo, agrupada por estado). */
    vistaInicial?: Partial<EstadoVista>;
    /** Botón «Exportar» (CSV y Excel de la vista actual, TA28). De fábrica, sí: `false` lo quita (GRL-988). */
    exportable?: boolean;
};
/** Texto de una celda según su tipo, con números y fechas en español de España. */
export declare function formatoCelda(tipo: ColumnaLogica<unknown>["tipo"], v: ValorCelda): string;
export declare function Tabla<F>(props: TablaProps<F>): import("react").JSX.Element;
