import { type ColumnaLogica, type Grupo } from "./logica.js";
export type ColumnaExportable<F> = ColumnaLogica<F> & {
    /** Valor para el archivo, si no es el de la celda. */
    exportar?: (fila: F) => string | number | null;
};
export type TipoHoja = "texto" | "numero" | "importe" | "fecha";
export type HojaVista<F> = {
    columnas: {
        columna: ColumnaExportable<F>;
        titulo: string;
        tipo: TipoHoja;
    }[];
    filas: (string | number | null)[][];
};
/** Valor de una celda para el archivo: cifras como números, fechas en ISO y el resto, el texto de la celda. */
export declare function valorExportado<F>(c: ColumnaExportable<F>, fila: F): string | number | null;
/**
 * Filas de la vista, en el mismo orden que «Exportar»: las ya filtradas, buscadas y ordenadas. Con grupos, grupo a
 * grupo. Sin filas hijas. La usan la hoja y el aviso `alCambiarFilasFiltradas`.
 */
export declare function filasDeLaVista<F>(filas: readonly F[], grupos?: readonly Grupo<F>[] | null): F[];
/**
 * La hoja de la vista. `filas` son las ya filtradas, buscadas y ordenadas; `visibles`, las columnas que se ven, en su
 * orden. Con `grupo`, las filas van en el orden de sus grupos y la columna del grupo, delante si no se ve.
 */
export declare function hojaDeLaVista<F>(filas: readonly F[], visibles: readonly ColumnaExportable<F>[], grupo?: {
    columna: ColumnaExportable<F>;
    grupos: readonly Grupo<F>[];
} | null): HojaVista<F>;
