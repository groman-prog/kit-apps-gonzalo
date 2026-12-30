/** Tipo de la columna: decide cómo se ordena, qué filtro lleva, cómo se alinea y cómo se exporta. */
export type TipoColumna = "texto" | "numero" | "importe" | "fecha" | "lista";
/** Valor de una celda para ordenar, filtrar y exportar. Fecha: ISO (`aaaa-mm-dd`, o con hora). Lista: una o varias opciones. */
export type ValorCelda = string | number | boolean | null | undefined | readonly string[];
export type Total = "suma" | "media";
export type ColumnaLogica<F> = {
    id: string;
    /** Nombre de la columna en la cabecera, los menús, los chips y la exportación. */
    titulo: string;
    tipo: TipoColumna;
    valor: (fila: F) => ValorCelda;
    /** Texto que se busca y que se ve, si no es el valor tal cual (por ejemplo, un nombre en vez de un id). */
    texto?: (fila: F) => string;
    /** Lista cerrada: las opciones en su orden. Si falta, salen de las filas, de la A a la Z. */
    opciones?: readonly string[];
    /** Suma o media al pie, de lo filtrado (TA27). Una función da totales propios (por ejemplo, una media ponderada). */
    total?: Total | ((filas: readonly F[]) => number | null);
    sinOrden?: boolean;
    sinFiltro?: boolean;
    /** Se puede agrupar por ella (TA20). De fábrica: las de tipo lista y texto. */
    agrupable?: boolean;
    /** No sale en la exportación (por ejemplo, una columna de acciones). */
    sinExportar?: boolean;
};
export type FiltroColumna = {
    tipo: "texto";
    texto: string;
} | {
    tipo: "fecha";
    desde: string | null;
    hasta: string | null;
} | {
    tipo: "numero";
    min: number | null;
    max: number | null;
} | {
    tipo: "lista";
    valores: string[];
};
export type Direccion = "asc" | "desc";
export type ReglaOrden = {
    id: string;
    dir: Direccion;
};
/** Lo que se restablece con «Restablecer vista» (TA30). */
export type EstadoVista = {
    orden: ReglaOrden[];
    filtros: Record<string, FiltroColumna>;
    busqueda: string;
    grupo: string | null;
    plegados: string[];
};
/** Lo que se restablece con «Restablecer columnas» (TA30). `orden` vacío es el de fábrica. */
export type EstadoColumnas = {
    anchos: Record<string, number>;
    ocultas: string[];
    /** Columnas fijas además de la primera, que va siempre fija: las de fábrica (GRL-1000) o las que elija la persona. */
    fijas: string[];
    orden: string[];
};
export declare const MAX_ORDEN = 3;
export declare const MAX_FIJAS = 3;
/** Lo que queda libre a la derecha de las columnas pegadas para ver el resto al desplazar (TA13): 120 px o un cuarto de la caja. */
export declare const HUECO_LIBRE = 120;
export declare const PARTE_LIBRE = 0.25;
export declare const ANCHO_MIN = 48;
export declare const ANCHO_MAX = 480;
export declare const OPCION_VACIA = "Sin dato";
export declare const VISTA_VACIA: EstadoVista;
export declare const COLUMNAS_VACIAS: EstadoColumnas;
/** Minúsculas y sin tildes, para buscar «contiene». */
export declare function normalizarTexto(t: string): string;
export declare const esVacio: (v: ValorCelda) => boolean;
/** El día de una fecha. Con hora, el día en hora de Madrid, que es el que se ve en pantalla. */
export declare const diaDeFecha: (v: ValorCelda) => string;
/** Compara dos valores; los vacíos van siempre al final, también en descendente. */
export declare function compararValores(tipo: TipoColumna, a: ValorCelda, b: ValorCelda, dir: Direccion): number;
/**
 * Ordena por varias columnas (TA22): la primera regla manda y las siguientes desempatan. A igualdad, se conserva
 * el orden de entrada.
 */
export declare function ordenarFilas<F>(filas: readonly F[], columnas: readonly ColumnaLogica<F>[], orden: readonly ReglaOrden[]): F[];
/**
 * Pulsar la cabecera (TA22). Sin Mayús: solo esa columna, ascendente, descendente y sin orden. Con Mayús: se añade
 * como regla siguiente (hasta tres), o cambia de sentido, o sale si ya estaba en descendente.
 */
export declare function ordenAlPulsar(actual: readonly ReglaOrden[], id: string, conMayus: boolean): ReglaOrden[];
/** Opciones de una lista en este valor; la celda vacía es `OPCION_VACIA`. */
export declare function opcionesDeValor(v: ValorCelda): string[];
export declare function filtroActivo(f: FiltroColumna | undefined): boolean;
/** ¿Cumple el valor el filtro? Un filtro sin nada no filtra. */
export declare function cumpleFiltro(v: ValorCelda, filtro: FiltroColumna, texto?: string): boolean;
/** Filtros con algo puesto, solo de columnas que existen y del tipo que toca. */
export declare function filtrosActivos<F>(vista: EstadoVista, columnas: readonly ColumnaLogica<F>[]): {
    columna: ColumnaLogica<F>;
    filtro: FiltroColumna;
}[];
/** Texto de una celda tal y como se ve y se busca. */
export declare function textoCelda<F>(columna: ColumnaLogica<F>, fila: F): string;
/** Búsqueda de la tabla (TA24): todas las palabras deben salir en alguna de las columnas visibles o en el texto
 * extra que da la app (`masTexto`, por ejemplo los formatos y lotes de las líneas de un pedido; GRL-1054). */
export declare function cumpleBusqueda<F>(fila: F, columnasVisibles: readonly ColumnaLogica<F>[], busqueda: string, masTexto?: (fila: F) => string): boolean;
/** Filtros (todos a la vez), búsqueda y orden. */
export declare function aplicarVista<F>(filas: readonly F[], columnas: readonly ColumnaLogica<F>[], vista: EstadoVista, visibles?: readonly ColumnaLogica<F>[], masTexto?: (fila: F) => string): F[];
/** Opciones de una lista: las declaradas o las de las filas (de la A a la Z), con «Sin dato» al final si hay vacías. */
export declare function opcionesDeColumna<F>(columna: ColumnaLogica<F>, filas: readonly F[]): string[];
export type Grupo<F> = {
    clave: string;
    filas: F[];
};
export declare const esAgrupable: <F>(c: ColumnaLogica<F>) => boolean;
/**
 * Agrupa las filas (ya filtradas y ordenadas) por el texto de una columna. Los grupos van en el orden de la lista
 * declarada; si no hay lista y las filas vienen ordenadas por esa columna (`ordenada`), en ese mismo orden (así las
 * fechas salen por fecha y no por su texto); si no, de la A a la Z. «Sin dato», siempre al final. Dentro de cada grupo
 * se conserva el orden. Los grupos vacíos no existen.
 */
export declare function agruparFilas<F>(filas: readonly F[], columna: ColumnaLogica<F>, ordenada?: boolean): Grupo<F>[];
/** Totales de las columnas que lo piden, de las filas dadas. Una columna sin números da null. */
export declare function calcularTotales<F>(filas: readonly F[], columnas: readonly ColumnaLogica<F>[]): Record<string, number | null>;
/** GRL-1053: un número por debajo de cero en una columna de número o de importe (para pintarlo en rojo, CO5). */
export declare function esNegativo(tipo: TipoColumna, v: ValorCelda): boolean;
export declare const limitarAncho: (px: number) => number;
/** Ids en el orden de la persona: los guardados que existen, y después los nuevos, en su orden de fábrica. */
export declare function idsEnOrden(idsFabrica: readonly string[], orden: readonly string[]): string[];
/** Las fijas en vigor: la primera de fábrica siempre, más las elegidas que existen, hasta tres. */
export declare function fijasEnVigor(idsFabrica: readonly string[], fijas: readonly string[]): string[];
/**
 * Cuántas columnas fijas se quedan pegadas a la izquierda (GRL-1000). La primera, siempre; las demás, mientras dejen
 * sitio para el resto. Las que no caben pegadas no se quitan: van a continuación y se llega a ellas desplazando la
 * tabla de lado. Con el ancho de la caja aún sin medir (0), todas.
 */
export declare function cuantasPegadas(anchosFijas: readonly number[], anchoCaja: number): number;
/**
 * Columnas que se pintan y en qué orden: primero las fijas (en el orden de la persona), después el resto. Una fija
 * no se puede ocultar. `quitadas` son las que salen por falta de ancho en el móvil (TA21).
 */
export declare function columnasAPintar<C extends {
    id: string;
}>(columnas: readonly C[], estado: EstadoColumnas, quitadas?: ReadonlySet<string>): {
    columna: C;
    fija: boolean;
}[];
/** Sube o baja una columna un puesto entre las de su clase (las fijas solo entre fijas). Devuelve el orden nuevo. */
export declare function moverColumna(idsFabrica: readonly string[], estado: EstadoColumnas, id: string, paso: -1 | 1): string[];
/** Lleva una columna delante o detrás de otra (arrastre de la cabecera). Fijas y no fijas no se mezclan. */
export declare function llevarColumna(idsFabrica: readonly string[], estado: EstadoColumnas, id: string, destino: string, lado: "antes" | "despues"): string[];
/** Fija o suelta una columna (la primera no se suelta; como mucho, tres fijas). */
export declare function alternarFija(idsFabrica: readonly string[], estado: EstadoColumnas, id: string): string[];
/** Vista de fábrica de una tabla: la vacía, con lo que la app quiera de partida (por ejemplo, agrupada por estado). */
export declare function vistaDeFabrica(parcial?: Partial<EstadoVista>): EstadoVista;
/** ¿La vista es distinta de la de fábrica? */
export declare function hayCambiosVista(v: EstadoVista, fabrica?: EstadoVista): boolean;
export declare function hayCambiosColumnas(c: EstadoColumnas, idsFabrica: readonly string[], ocultasFabrica?: readonly string[], fijasFabrica?: readonly string[]): boolean;
/** Resumen de un filtro para su chip: «contiene «ana»», «desde el 01/11/2026», «entre 1.000 y 5.000», «Abierta, Cerrada». */
export declare function textoFiltro(f: FiltroColumna): string;
/** Filtro vacío del tipo que toca a la columna. */
export declare function filtroVacio(tipo: TipoColumna): FiltroColumna;
