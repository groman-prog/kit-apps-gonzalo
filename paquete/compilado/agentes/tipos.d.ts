export type TipoAgente = {
    clave: string;
    nombre: string;
    queHace: string;
};
export declare const TIPOS: {
    readonly clasificar: {
        readonly clave: "clasificar";
        readonly nombre: "Clasificador";
        readonly queHace: "Elige de una lista cerrada, con su confianza y su motivo.";
    };
};
export type ClaveTipo = keyof typeof TIPOS;
