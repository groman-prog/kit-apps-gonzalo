import { type Reporte, type TipoReporte } from "./logica.js";
type Respuesta<T> = PromiseLike<{
    data: T | null;
    error: unknown;
}>;
type Consulta<T> = {
    order: (columna: string, opciones: {
        ascending: boolean;
    }) => {
        limit: (n: number) => Respuesta<T[]>;
    };
};
/** Lo que el kit necesita del cliente de Supabase de la app (las tablas aún no están en los tipos de Lovable). */
export type ClienteReportes = {
    from: (tabla: string) => {
        select: (columnas: string) => Consulta<unknown>;
    };
    rpc: (funcion: string, argumentos?: Record<string, unknown>) => Respuesta<unknown>;
};
export interface NuevoReporte {
    tipo: TipoReporte;
    texto: string;
    pantalla: string;
    navegador: string | null;
}
/** Clave para React Query y para el tiempo real: la misma en todas las apps. */
export declare const CLAVE_REPORTES: readonly ["reportes", "mios"];
export declare function crearConsultasReportes(cliente: ClienteReportes): {
    leerMisReportes: () => Promise<Reporte[]>;
    crearReporte: (nuevo: NuevoReporte) => Promise<string>;
    escribirMensaje: (reporteId: string, texto: string) => Promise<void>;
    apuntarEntrada: () => void;
};
export type ConsultasReportes = ReturnType<typeof crearConsultasReportes>;
export {};
