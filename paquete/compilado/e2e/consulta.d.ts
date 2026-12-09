/**
 * Consulta de mentira (GRL-929): responde como la base de datos (PostgREST) a lo más común que piden las apps,
 * sobre filas inventadas. Sirve solo para las pruebas: nunca llega a la app publicada.
 *
 * Entiende: col=eq.v, neq, gt, gte, lt, lte, like, ilike (con *), in.(a,b), is.null|true|false, not.<op>,
 * or=(a.eq.1,b.is.null), order=col.asc|desc[.nullsfirst|.nullslast] (varias, con coma), limit y offset.
 * No entiende las tablas relacionadas de select: devuelve las filas tal cual se inventaron (ponles ya lo
 * relacionado si la pantalla lo necesita).
 */
export type Fila = Record<string, unknown>;
/** Si el valor de la fila cumple el filtro («eq.5», «not.is.null», «in.(a,b)»…). */
export declare function cumple(valor: unknown, filtro: string): boolean;
/** Aplica a las filas la consulta de la dirección. Devuelve las filas de la página y el total antes de limit. */
export declare function consultar(filas: Fila[], parametros: URLSearchParams): {
    filas: Fila[];
    total: number;
};
