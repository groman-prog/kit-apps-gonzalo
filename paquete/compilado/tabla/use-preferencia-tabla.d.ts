import { type EstadoVista } from "./logica.js";
import { type AlmacenPreferencias, type PreferenciaTabla } from "./preferencias.js";
export declare const ESPERA_GUARDADO_MS = 500;
export declare function usePreferenciaTabla({ idTabla, ids, ocultasFabrica, fijasFabrica, vistaFabrica, almacen, alFallar, }: {
    idTabla: string;
    ids: readonly string[];
    ocultasFabrica: readonly string[];
    /** Columnas fijas de partida, además de la primera (GRL-1000). */
    fijasFabrica?: readonly string[];
    /** Vista de partida y a la que vuelve «Restablecer vista». */
    vistaFabrica?: EstadoVista;
    almacen?: AlmacenPreferencias;
    alFallar?: (error: unknown) => void;
}): [PreferenciaTabla, (cambio: (p: PreferenciaTabla) => PreferenciaTabla) => void];
