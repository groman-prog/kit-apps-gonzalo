export type TipoCsv = "texto" | "numero" | "importe" | "fecha";
export type CeldaCsv = string | number | null | undefined;
export type HojaCsv = {
    columnas: {
        titulo: string;
        tipo: TipoCsv;
    }[];
    filas: CeldaCsv[][];
};
export declare const SEPARADOR_CSV = ";";
/** Texto de una celda del CSV según el tipo de su columna. */
export declare function celdaCsv(v: CeldaCsv, tipo: TipoCsv): string;
/** El CSV entero, con el BOM delante, la fila de títulos y una línea por fila. */
export declare function crearCsv(hoja: HojaCsv): string;
/** Nombre del archivo: «<nombre> aaaa-mm-dd.csv», sin caracteres que den problemas. */
export declare function nombreArchivoCsv(nombre: string, hoy?: Date): string;
/** Descarga el .csv en el navegador. */
export declare function descargarCsv(hoja: HojaCsv, archivo: string): void;
