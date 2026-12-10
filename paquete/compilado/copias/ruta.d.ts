import type { ResultadoTanda } from "./copia.js";
import { type EstadoReintentos } from "./reintentos.js";
export interface DependenciasRuta {
    /** Devuelve una respuesta de rechazo o null si la llamada trae la clave buena (ver `autenticarConToken`). */
    autenticar: (r: Request) => Promise<Response | null>;
    /** ¿La copia de hoy ya está completa? Entonces la llamada no hace nada. */
    yaHecha: () => Promise<boolean>;
    /** Estado de los reintentos de hoy (sin fila, el inicial). */
    leerReintentos?: () => Promise<EstadoReintentos>;
    guardarReintentos?: (e: EstadoReintentos) => Promise<void>;
    tanda: () => Promise<ResultadoTanda>;
    ahora?: () => Date;
}
/**
 * Comprueba `Authorization: Bearer <clave>` con `validar` (en cada app, una función de la base que compara con la
 * clave de su caja fuerte). Si no vale y hay `respaldo` (p. ej. `authenticateCronRequest` de Lovable), prueba con él.
 * Sin clave buena: 401, sin decir por qué.
 */
export declare function autenticarConToken(r: Request, validar: (token: string) => Promise<boolean>, respaldo?: (r: Request) => Promise<Response | null>): Promise<Response | null>;
export declare function manejarCopiaDiaria(r: Request, d: DependenciasRuta): Promise<Response>;
