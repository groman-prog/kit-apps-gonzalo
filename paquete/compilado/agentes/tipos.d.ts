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
    readonly revisar_lectura: {
        readonly clave: "revisar_lectura";
        readonly nombre: "Revisor de lectura";
        readonly queHace: "Lee por su cuenta un documento que ya leyó un programa con reglas fijas. La app compara las dos lecturas y lo que no coincide queda como duda para una persona.";
    };
};
export type ClaveTipo = keyof typeof TIPOS;
