import type { ResultadoTanda } from "./copia.js";
import { type EstadoReintentos } from "./reintentos.js";
export interface DependenciasRuta {
    /** `authenticateCronRequest`: devuelve una respuesta de rechazo o null si el secreto es correcto. */
    autenticar: (r: Request) => Promise<Response | null>;
    /** ¿La copia de hoy ya está completa? Entonces la llamada no hace nada. */
    yaHecha: () => Promise<boolean>;
    /** Estado de los reintentos de hoy (sin fila, el inicial). */
    leerReintentos?: () => Promise<EstadoReintentos>;
    guardarReintentos?: (e: EstadoReintentos) => Promise<void>;
    tanda: () => Promise<ResultadoTanda>;
    ahora?: () => Date;
}
export declare function manejarCopiaDiaria(r: Request, d: DependenciasRuta): Promise<Response>;
