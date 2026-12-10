import type { ResumenCopia } from "./copia.js";
export declare const ESPERA_INICIAL_MIN = 5;
export declare const MAX_FALLOS_SEGUIDOS = 4;
/** Lo que se guarda en el progreso del día (clave «intentos»). */
export interface EstadoReintentos {
    fallos: number;
    /** ISO: antes de esta hora no se vuelve a intentar. */
    siguiente_en: string | null;
    ultimo_error: string | null;
}
export declare const ESTADO_INICIAL: EstadoReintentos;
/** Minutos de espera tras `fallos` fallos seguidos: 5, 10, 20, 40. */
export declare function esperaTrasFallos(fallos: number, inicialMin?: number): number;
/** Apunta un fallo: la siguiente tanda espera el doble que la anterior. El motivo nunca lleva claves (lo recorta). */
export declare function trasFallo(e: EstadoReintentos, ahora: Date, motivo: string): EstadoReintentos;
export type Decision = {
    intentar: true;
} | {
    intentar: false;
    motivo: "esperando" | "agotado";
    hasta?: string;
};
/** ¿Toca intentar ahora? No, si se está esperando tras un fallo o si ya se agotaron los intentos de la noche. */
export declare function decidirIntento(e: EstadoReintentos, ahora: Date): Decision;
/**
 * La copia del día está completa si se anotó sin archivos pendientes. Los fallidos (por ejemplo, un archivo de
 * más de 40 MB) no se arreglan repitiendo: salen en el resumen y la revisión de la mañana avisa.
 */
export declare function copiaDelDiaCompleta(resumen: Pick<ResumenCopia, "archivos_pendientes"> | null): boolean;
/** Tarea programada recomendada (cron, UTC): cada 5 minutos de 01:00 a 04:55 (de 2:00 a 5:55 en España en invierno). */
export declare const CRON_COPIA = "*/5 1-4 * * *";
