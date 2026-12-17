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
/**
 * Una parte del mensaje al modelo (GRL-1021): texto, un PDF o una imagen. Así un agente puede leer un documento
 * entero, también escaneado, sin que la app llame a la IA a mano. Se crean con `parteTexto` y `parteArchivo`.
 */
export type ParteMensaje = {
    type: "text";
    text: string;
} | {
    type: "file";
    file: {
        filename: string;
        file_data: string;
    };
} | {
    type: "image_url";
    image_url: {
        url: string;
    };
};
/** Tipos de archivo que se pueden mandar a la IA como adjunto. */
export declare const TIPOS_ADJUNTO: readonly ["application/pdf", "image/jpeg", "image/png"];
export declare function parteTexto(texto: string): ParteMensaje;
/** Un PDF va como «file» y una imagen como «image_url», los dos en base64. Otro tipo lanza un error. */
export declare function parteArchivo(p: {
    nombre: string;
    mime: string;
    base64: string;
}): ParteMensaje;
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
    /** El texto del mensaje o, para mandar archivos, sus partes (`parteTexto`, `parteArchivo`). */
    mensaje: string | readonly ParteMensaje[];
    herramienta: Herramienta;
    tiempoMs: number;
    buscar?: typeof fetch;
}): Promise<RespuestaPasarela>;
/** El mensaje de error de la pasarela, corto y en una línea. Vacío si no se puede leer. */
export declare function detalleDeError(r: Response): Promise<string>;
