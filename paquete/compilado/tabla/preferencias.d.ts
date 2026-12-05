import { type EstadoColumnas, type EstadoVista } from "./logica.js";
export type PreferenciaTabla = {
    vista: EstadoVista;
    columnas: EstadoColumnas;
};
export declare const PREFERENCIA_VACIA: PreferenciaTabla;
/** Almacén de preferencias por usuario. `leer` devuelve null si no hay nada; lanza si falla. */
export interface AlmacenPreferencias {
    /** Id del usuario con sesión, o null. Se usa para la copia local, que pinta al instante. */
    usuario(): Promise<string | null>;
    leer(clave: string): Promise<unknown>;
    guardar(clave: string, valor: unknown): Promise<void>;
    borrar?(clave: string): Promise<void>;
}
/** Clave por tabla y versionada: `tabla.<id>.v2` (la v1 es la de Compras de Core Arrebola). */
export declare const clavePreferencia: (idTabla: string) => string;
export declare const claveLocal: (clave: string, usuario: string | null) => string;
export declare const MAX_PLEGADOS = 200;
/**
 * Lee una preferencia guardada (base o copia local). Lo que no vale o ya no existe se descarta: nunca rompe la
 * pantalla. `ids` son las columnas de la tabla hoy.
 */
export declare function leerPreferencia(x: unknown, ids: readonly string[]): PreferenciaTabla;
/** Lo que se guarda: solo filtros con algo puesto. */
export declare function preferenciaParaGuardar(p: PreferenciaTabla): PreferenciaTabla;
/** Almacén que solo usa el navegador (sin sesión o sin base). */
export declare const almacenNavegador: AlmacenPreferencias;
export declare function leerLocal(clave: string): unknown;
export declare function escribirLocal(clave: string, valor: unknown): void;
