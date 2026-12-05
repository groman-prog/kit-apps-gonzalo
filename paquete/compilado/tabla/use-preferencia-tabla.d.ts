import { type AlmacenPreferencias, type PreferenciaTabla } from "./preferencias.js";
export declare const ESPERA_GUARDADO_MS = 500;
export declare function usePreferenciaTabla({ idTabla, ids, ocultasFabrica, almacen, alFallar, }: {
    idTabla: string;
    ids: readonly string[];
    ocultasFabrica: readonly string[];
    almacen?: AlmacenPreferencias;
    alFallar?: (error: unknown) => void;
}): [PreferenciaTabla, (cambio: (p: PreferenciaTabla) => PreferenciaTabla) => void];
