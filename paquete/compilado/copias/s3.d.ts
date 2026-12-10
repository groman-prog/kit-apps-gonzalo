export declare const REGION = "fr-par";
export declare const HOST = "s3.fr-par.scw.cloud";
export declare const CONTENEDOR = "gonzalo-copias-apps-k7m2qx";
export declare const DIAS_RETENCION = 30;
export declare function sha256Hex(d: string | Uint8Array): Promise<string>;
export interface Peticion {
    metodo: string;
    /** Ruta sin codificar, empieza por «/». */
    ruta: string;
    cuerpo?: Uint8Array;
    cabeceras?: Record<string, string>;
}
/** Firma AWS Signature V4 (servicio s3, región fr-par). Devuelve la URL y las cabeceras que hay que enviar. */
export declare function firmar(p: Peticion, acceso: string, secreto: string, ahora: Date): Promise<{
    url: string;
    cabeceras: Record<string, string>;
}>;
/** Saca `<Code>` de la respuesta XML de error de S3 (nunca devuelve el cuerpo entero). */
export declare function codigoError(xml: string): string | null;
/** Fecha hasta la que el objeto no se puede borrar ni acortar: ahora + 30 días, en ISO sin milisegundos. */
export declare function fechaRetencion(ahora: Date): string;
export interface Almacen {
    subir(clave: string, bytes: Uint8Array): Promise<void>;
}
export interface OpcionesAlmacen {
    acceso: string;
    secreto: string;
    fetch: typeof fetch;
    ahora: () => Date;
}
/** Almacén real: cada subida lleva retención COMPLIANCE de 30 días. */
export declare function crearAlmacen(o: OpcionesAlmacen): Almacen;
