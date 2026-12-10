export const ESPERA_INICIAL_MIN = 5;
export const MAX_FALLOS_SEGUIDOS = 4;
export const ESTADO_INICIAL = { fallos: 0, siguiente_en: null, ultimo_error: null };
/** Minutos de espera tras `fallos` fallos seguidos: 5, 10, 20, 40. */
export function esperaTrasFallos(fallos, inicialMin = ESPERA_INICIAL_MIN) {
    return fallos <= 0 ? 0 : inicialMin * 2 ** (fallos - 1);
}
/** Apunta un fallo: la siguiente tanda espera el doble que la anterior. El motivo nunca lleva claves (lo recorta). */
export function trasFallo(e, ahora, motivo) {
    const fallos = e.fallos + 1;
    return {
        fallos,
        siguiente_en: new Date(ahora.getTime() + esperaTrasFallos(fallos) * 60_000).toISOString(),
        ultimo_error: motivo.slice(0, 300),
    };
}
/** ¿Toca intentar ahora? No, si se está esperando tras un fallo o si ya se agotaron los intentos de la noche. */
export function decidirIntento(e, ahora) {
    if (e.fallos >= MAX_FALLOS_SEGUIDOS)
        return { intentar: false, motivo: "agotado" };
    if (e.siguiente_en && ahora.getTime() < new Date(e.siguiente_en).getTime())
        return { intentar: false, motivo: "esperando", hasta: e.siguiente_en };
    return { intentar: true };
}
/**
 * La copia del día está completa si se anotó sin archivos pendientes. Los fallidos (por ejemplo, un archivo de
 * más de 40 MB) no se arreglan repitiendo: salen en el resumen y la revisión de la mañana avisa.
 */
export function copiaDelDiaCompleta(resumen) {
    return !!resumen && resumen.archivos_pendientes === 0;
}
/** Tarea programada recomendada (cron, UTC): cada 5 minutos de 01:00 a 04:55 (de 2:00 a 5:55 en España en invierno). */
export const CRON_COPIA = "*/5 1-4 * * *";
