export type TipoExcel = "texto" | "numero" | "importe" | "fecha";
export type CeldaExcel = string | number | null | undefined;
export type HojaExcel = {
    nombre: string;
    columnas: {
        titulo: string;
        tipo: TipoExcel;
        ancho?: number;
    }[];
    filas: CeldaExcel[][];
};
export declare function crc32(datos: Uint8Array): number;
/** Junta archivos en un zip sin comprimir. */
export declare function crearZip(archivos: {
    nombre: string;
    datos: Uint8Array;
}[]): Uint8Array;
/** Letra de la columna de Excel: 0 → A, 25 → Z, 26 → AA. */
export declare function letraColumna(i: number): string;
/** Número de serie de Excel de una fecha ISO (`aaaa-mm-dd`), o null si no es una fecha. */
export declare function serieExcel(iso: string): number | null;
/** Nombre de hoja válido para Excel: sin `[]:*?/\` y de 31 caracteres como mucho. */
export declare function nombreHoja(t: string): string;
/** El .xlsx con una hoja. */
export declare function crearXlsx(hoja: HojaExcel): Uint8Array;
/** Nombre del archivo: «<nombre> aaaa-mm-dd.xlsx», sin caracteres que den problemas. */
export declare function nombreArchivo(nombre: string, hoy?: Date): string;
/** Descarga el .xlsx en el navegador. */
export declare function descargarXlsx(hoja: HojaExcel, archivo: string): void;
