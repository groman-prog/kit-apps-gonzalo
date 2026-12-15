import { type Herramienta, type ParteMensaje } from "./pasarela.js";
import { type Autonomia, type Exito, type Medida, type MotivoParada, type PorDefecto } from "./logica.js";
import { type ClaveTipo } from "./tipos.js";
/** Quién ha lanzado la ejecución: una persona desde una pantalla, una tarea programada o una prueba desde CC. */
export type Origen = "persona" | "tarea" | "prueba";
/** Quién ha decidido qué hacer con lo que propuso el agente. */
export type Quien = {
    tipo: "persona";
    usuarioId: string;
} | {
    tipo: "agente";
};
export type DefinicionAgente<E, S> = {
    /** Única en la app, la misma que la fila de agente_config (minúsculas, números y guiones). */
    clave: string;
    tipo: ClaveTipo;
    nombre: string;
    queHace: string;
    /** Texto de sistema del agente. Las instrucciones de Control Center van debajo, nunca en su lugar. */
    base: string;
    herramienta: Herramienta;
    /** El mensaje con los datos. Para que lea un PDF o una imagen, devuelve partes (`parteTexto`, `parteArchivo`). */
    mensaje: (entrada: E) => string | readonly ParteMensaje[];
    /** Comprueba la respuesta del modelo y devuelve la salida. Si no vale, lanza un Error con un mensaje en español. */
    validar: (datos: unknown, entrada: E) => S;
    /** Qué se guarda en el rastro. Por defecto, la entrada y la salida tal cual: quita aquí los datos personales. */
    rastro?: {
        entrada?: (entrada: E) => unknown;
        salida?: (salida: S, respuesta: unknown) => unknown;
    };
    /**
     * Qué es un acierto y qué campos de la propuesta puede corregir una persona (GRL-1012). Lo que dice
     * `queEsUnAcierto` va también en la fila de agente_config (que_es_acierto) y se lee en Control Center.
     */
    exito: Exito;
    /** Las autonomías que soporta el código de este agente. Control Center solo puede elegir entre estas. */
    autonomias: readonly Autonomia[];
    porDefecto: PorDefecto;
};
/** Comprueba la definición al cargar el módulo: un error aquí es un error de programación, no de la IA. */
export declare function definirAgente<E, S>(d: DefinicionAgente<E, S>): DefinicionAgente<E, S>;
type Respuesta<T> = PromiseLike<{
    data: T | null;
    error: {
        message: string;
    } | null;
}>;
/** Lo que el kit usa del cliente de Supabase de la app (el de servicio). La app pasa el suyo con un cast. */
export type ClienteAgentes = {
    from(tabla: string): {
        select(columnas: string): {
            eq(columna: string, valor: string): {
                maybeSingle(): Respuesta<unknown>;
            };
        };
        insert(fila: Record<string, unknown>): {
            select(columnas: string): {
                single(): Respuesta<{
                    id: string;
                }>;
            };
        };
    };
    rpc(funcion: string, args: Record<string, unknown>): Respuesta<unknown>;
};
export type Resultado<S> = {
    estado: "ok";
    salida: S;
    autonomia: Autonomia;
    modelo: string;
    ejecucionId: string | null;
} | {
    estado: "parada";
    motivo: MotivoParada;
    mensaje: string;
    ejecucionId: string | null;
} | {
    estado: "fallo" | "no_valida";
    mensaje: string;
    ejecucionId: string | null;
};
export declare function crearAgentes(opciones: {
    admin: ClienteAgentes;
    /** La LOVABLE_API_KEY de la app, leída en el servidor en el momento de llamar. */
    clavePasarela: () => string | undefined;
    buscar?: typeof fetch;
    ahora?: () => number;
}): {
    ejecutar: <E, S>(def: DefinicionAgente<E, S>, entrada: E, quien?: {
        usuarioId?: string | null;
        origen?: Origen;
    }) => Promise<Resultado<S>>;
    registrarDecision: (ejecucionId: string, decision: unknown, quien: Quien, medida?: Medida) => Promise<void>;
};
export {};
