/** Cuántos fallos distintos se mandan, como mucho, por cada vez que se abre la app. */
export declare const MAX_FALLOS_POR_CARGA = 10;
/** Largo máximo del mensaje que se manda (la base lo deja en 300 tras limpiarlo). */
export declare const LARGO_MENSAJE = 1000;
/** El mensaje técnico de un error, en una línea: «TypeError: x is undefined». Nunca la pila. */
export declare function mensajeDeFallo(error: unknown): string;
/** Ruido del navegador que no es un fallo de la app. */
export declare function debeIgnorarse(mensaje: string): boolean;
export type Apuntador = {
    /** true si el fallo se manda; false si es ruido, ya se mandó o se ha llegado al tope. */
    apuntar(error: unknown, ruta: string): boolean;
};
/**
 * Manda cada fallo distinto (mensaje y pantalla) una sola vez por carga, hasta el tope.
 * Si mandarlo falla, no pasa nada: nunca se rompe la pantalla por apuntar un fallo.
 */
export declare function crearApuntador(enviar: (mensaje: string, ruta: string) => Promise<void>, maximo?: number): Apuntador;
/**
 * ¿La respuesta del servidor es un fallo que hay que apuntar? Las de 500 en adelante, salvo las
 * de las funciones de servidor (cabecera x-tss-serialized): esas las recibe la pantalla, que las
 * enseña al usuario o, si no las espera, las apunta ella.
 */
export declare function esFalloDeServidor(estado: number, cabeceras: Headers): boolean;
/** Deja terminar una tarea después de responder (waitUntil del servidor) sin hacer esperar a nadie. */
export declare function sinHacerEsperar(ctx: unknown, tarea: Promise<unknown>): void;
