export declare function formatoNumero(n: number | null | undefined): string;
export declare function formatoImporte(n: number | null | undefined): string;
/** Lee un número escrito en español: «1.234,5», «1234,5», «12.5» o «−3». Devuelve null si no es un número. */
export declare function leerNumero(texto: string): number | null;
/** «05/12/2026»: para tablas y Excel. */
export declare function formatoFecha(iso: string | null | undefined): string;
/** «5 dic» (o «5 dic 2025» si no es de este año): para textos cortos. */
export declare function formatoFechaCorta(iso: string | null | undefined, hoy?: Date): string;
/** Lee «5/12/2026», «05-12-26» o «2026-12-05» y devuelve el día ISO, o null. */
export declare function leerFecha(texto: string): string | null;
/** «Hoy, 09:40», «Ayer, 17:12», «21 oct» o «21 oct 2025», en la hora de quien mira: para cuándo pasó algo (GRL-931). */
export declare function formatoMomento(iso: string | null | undefined, ahora?: Date): string;
