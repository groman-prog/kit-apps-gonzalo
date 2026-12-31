import { type ReactNode } from "react";
import { type ColumnaLogica, type EstadoVista, type ValorCelda } from "./logica.js";
import type { AlmacenPreferencias } from "./preferencias.js";
export type ColumnaTabla<F, H = never> = ColumnaLogica<F> & {
    /** Lo que se pinta en la celda. Si falta, el texto de la celda con el formato del tipo. */
    celda?: (fila: F) => ReactNode;
    /** Ancho de fábrica en px (TA1). */
    ancho?: number;
    /** Oculta de fábrica: sale en el menú «Columnas», apagada. */
    oculta?: boolean;
    /**
     * Fija de fábrica (GRL-1000): sale junto a la primera columna y nunca se quita por falta de ancho, tampoco en el móvil.
     * Si no cabe pegada a la izquierda, se llega a ella desplazando la tabla de lado. Como mucho, tres con la primera
     * (TA13). La persona puede soltarla en «Columnas». Quien ya tenía columnas guardadas en esa tabla conserva las suyas.
     */
    fija?: boolean;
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
    /** Lo que se pinta bajo esta columna en una fila hija (GRL-1054). Sin ella, la celda de la hija va vacía (TA11). */
    celdaHija?: (hija: H, padre: F) => ReactNode;
};
/** Filas que se despliegan (GRL-1054, TA6 a TA10): un pedido con sus líneas debajo, en las mismas columnas. */
export type FilasHijas<F, H> = {
    /** Las hijas de una fila (las líneas de un pedido). Una fila sin hijas no lleva chevron, solo su hueco (TA8). */
    de: (fila: F) => readonly H[];
    idHija: (hija: H) => string;
    /** «líneas»: para «Ver líneas de PED-0042» y el panel del móvil. De fábrica, «líneas». */
    nombrePlural?: string;
    /** Nombre de la fila en el chevron y en el panel del móvil («PED-0042»). Si falta, el texto de la primera columna. */
    nombreFila?: (fila: F) => string;
    /** Pulsar una hija (o Intro sobre ella) abre su detalle. Los controles de dentro no propagan el clic (TA18). En el
     * panel del móvil, el nombre de cada hija es un botón que cierra el panel y abre el detalle. */
    alPulsar?: (hija: H, padre: F) => void;
    /** La hija cuyo detalle está abierto (su `idHija`): su fila se resalta como la fila seleccionada (TA17). Si no se ve
     * (la fila está plegada, o la tabla es estrecha y no despliega), se resalta la fila de la que cuelga. */
    seleccionada?: string | null;
};
export type TablaProps<F, H = never> = {
    /** Nombre fijo de la tabla: con él se guarda lo que la persona cambia (TA31). No lo cambies sin motivo. */
    id: string;
    /** Nombre accesible y nombre del Excel: «Hojillas», «Fichajes»… */
    titulo: string;
    columnas: readonly ColumnaTabla<F, H>[];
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
    /** Texto que la búsqueda mira además de las columnas visibles (TA24), por ejemplo los formatos y lotes de las líneas. */
    textoBusqueda?: (fila: F) => string;
    /**
     * Avisa a la app de las filas que quedan tras la búsqueda y los filtros, en su orden (issue 597 de Core Arrebola), para
     * usarlas fuera de la tabla, por ejemplo en una exportación propia. Son todas, también las que aún no se han pintado y
     * las de los grupos plegados. Se llama al montar y solo cuando cambian.
     */
    alCambiarFilasVistas?: (filas: readonly F[]) => void;
    /** Filas que se despliegan (GRL-1054). En el ordenador, las hijas salen debajo; en el móvil, en un panel a pantalla
     * completa. Las filas abiertas no se recuerdan: al entrar, todas plegadas. Exportar baja solo las filas padre. */
    hijas?: FilasHijas<F, H>;
};
/** Sangría por nivel de las filas hijas (TA7): 20 px, definida solo aquí. */
export declare const PASO_NIVEL = 20;
/** Texto de una celda según su tipo, con números y fechas en español de España. */
export declare function formatoCelda(tipo: ColumnaLogica<unknown>["tipo"], v: ValorCelda): string;
export declare function Tabla<F, H = never>(props: TablaProps<F, H>): import("react").JSX.Element;
