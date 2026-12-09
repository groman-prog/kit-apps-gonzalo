// Tipos de agente (GRL-950): la forma de trabajar común. Un agente es un tipo puesto en un proceso de una app, con su
// texto base, su formato de salida y sus comprobaciones. Solo están los tipos que usa algún agente de verdad; cada
// tipo nuevo se añade cuando llega su primer agente.
export const TIPOS = {
    clasificar: {
        clave: "clasificar",
        nombre: "Clasificador",
        queHace: "Elige de una lista cerrada, con su confianza y su motivo.",
    },
};
