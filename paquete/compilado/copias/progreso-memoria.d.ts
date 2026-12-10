import type { Progreso, TablaHecha } from "./copia.js";
export declare function progresoEnMemoria(): Progreso & {
    tablas: Map<string, TablaHecha[]>;
};
