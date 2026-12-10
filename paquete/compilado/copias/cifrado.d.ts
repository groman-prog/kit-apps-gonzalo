export declare const MAGIA: Uint8Array<ArrayBuffer>;
export type JwkRsa = JsonWebKey & {
    kty: "RSA";
    n: string;
    e: string;
};
/** Lee la llave pública (JWK en JSON) del secreto. Falla si trae la parte privada: la app nunca debe tenerla. */
export declare function leerLlavePublica(texto: string): JwkRsa;
export declare function cifrar(datos: Uint8Array, publica: JwkRsa): Promise<Uint8Array>;
/** Abre una copia con la llave privada (JWK). Solo se usa en pruebas y en herramientas de Gonzalo; la app no la tiene. */
export declare function descifrar(objeto: Uint8Array, privada: JsonWebKey): Promise<Uint8Array>;
