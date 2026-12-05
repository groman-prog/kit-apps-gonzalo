import { type EstadoVista } from "./logica.js";
import { type AlmacenPreferencias, type PreferenciaTabla } from "./preferencias.js";
export declare const ESPERA_GUARDADO_MS = 500;
export declare function usePreferenciaTabla({ idTabla, ids, ocultasFabrica, vistaFabrica, almacen, alFallar, }: {
    idTabla: string;
    ids: readonly string[];
    ocultasFabrica: readonly string[];
    /** Vista de partida y a la que vuelve «Restablecer vista». */
    vistaFabrica?: EstadoVista;
    almacen?: AlmacenPreferencias;
    alFallar?: (error: unknown) => void;
}): [PreferenciaTabla, (cambio: (p: PreferenciaTabla) => PreferenciaTabla) => void];
