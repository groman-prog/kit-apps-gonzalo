/** Punto de conexión de la pasarela de IA de Lovable (compatible con la API de chat de OpenAI). */
export declare const PASARELA = "https://ai.gateway.lovable.dev/v1/chat/completions";
export type Herramienta = {
    type: "function";
    function: {
        name: string;
        description: string;
        parameters: unknown;
    };
};
export type MotivoPasarela = "sin_clave" | "tiempo" | "saturada" | "sin_saldo" | "error" | "formato";
/** Error de la pasarela con un mensaje en español que se puede enseñar tal cual. */
export declare class ErrorPasarela extends Error {
    readonly motivo: MotivoPasarela;
    readonly estado: number | null;
    constructor(motivo: MotivoPasarela, mensaje: string, estado?: number | null);
}
export type RespuestaPasarela = {
    datos: unknown;
    /** El modelo que ha contestado según la pasarela (o el pedido, si no lo dice). */
    modelo: string;
    /** Tokens que informa la pasarela, para el coste estimado. */
    uso: {
        entrada: number | null;
        salida: number | null;
    };
};
export declare function llamarPasarela(p: {
    clave: string | undefined;
    modelo: string;
    sistema: string;
    mensaje: string;
    herramienta: Herramienta;
    tiempoMs: number;
    buscar?: typeof fetch;
}): Promise<RespuestaPasarela>;
