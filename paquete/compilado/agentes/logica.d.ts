/** «propone»: deja una propuesta que una persona acepta o cambia. «actua»: hace el trabajo solo (se puede deshacer). */
export type Autonomia = "propone" | "actua";
export declare const AUTONOMIAS: readonly Autonomia[];
/** Lo que trae la fila de agente_config, ya comprobado. Los importes van en millonésimas de euro («micros»). */
export type ConfigAgente = {
    clave: string;
    activo: boolean;
    modelo: string;
    instrucciones: string;
    version: number;
    autonomia: Autonomia | null;
    topeGastoDiaMicros: number | null;
    topeTiempoMs: number | null;
    /** Precio por millón de tokens, en micros. Sin precio, el coste queda sin calcular (null). */
    precio: {
        entradaMicrosMillon: number;
        salidaMicrosMillon: number;
    } | null;
};
/** Lo que el agente usa si Control Center aún no ha mandado nada (o la tabla no existe). */
export type PorDefecto = {
    modelo: string;
    autonomia: Autonomia;
    tiempoMs: number;
};
/** Configuración con la que trabaja de verdad una ejecución: la de Control Center, rellenada con la de la app. */
export type ConfigEfectiva = {
    activo: boolean;
    modelo: string;
    instrucciones: string;
    version: number;
    autonomia: Autonomia;
    topeGastoDiaMicros: number | null;
    tiempoMs: number;
    precio: ConfigAgente["precio"];
};
/** Límites del tope de tiempo, iguales a los de la base (check de agente_config). */
export declare const TIEMPO_MINIMO_MS = 1000;
export declare const TIEMPO_MAXIMO_MS = 300000;
/**
 * Lee una fila de agente_config tal como la devuelve Supabase (bigint puede llegar como texto). Si la fila no es
 * válida devuelve null y el agente trabaja con los valores de la app.
 */
export declare function leerConfig(fila: unknown): ConfigAgente | null;
/**
 * Junta lo que manda Control Center con lo que trae el código del agente. Una autonomía que el código no soporta no
 * se usa nunca: vale la de la app. Sin fila, el agente está encendido y trabaja como hoy.
 */
export declare function configEfectiva(config: ConfigAgente | null, porDefecto: PorDefecto, autonomias: readonly Autonomia[]): ConfigEfectiva;
export type MotivoParada = "apagado" | "tope_gasto" | "modelo";
/**
 * Modelos que sirven para los agentes (GRL-1097, 17 dic 2026). Los agentes piden la respuesta con una herramienta de
 * función en Chat Completions de la pasarela de Lovable, y no todos los modelos la admiten: los GPT-6 solo admiten
 * `tools: []` ahí (contratos de `@lovable.dev/ai-gateway` 0.3.6), así que fallaban con un 400 de madrugada. Lista de
 * los que sí: GPT-5 (5.4, 5.5, 5.6 Luna, Sol y Terra…), `openai/chat-latest` y los Gemini de texto. Un modelo nuevo
 * no sirve hasta que se comprueba y se añade aquí (y en la puerta `agentes-control-center` del molde).
 */
export declare const PREFIJOS_MODELO_AGENTES: readonly ["openai/gpt-5", "openai/chat-latest", "google/gemini-"];
/** ¿Sirve este modelo para los agentes? Ni de imagen, voz, vídeo ni incrustaciones, aunque empiecen igual. */
export declare function modeloAdmiteHerramientas(modelo: string): boolean;
/** Por qué no se acepta un modelo, en llano, para Control Center y para el rastro. */
export declare function mensajeModeloNoVale(modelo: string): string;
/**
 * ¿Puede trabajar? Apagado desde Control Center, con un modelo que no sirve o con el gasto de hoy en el tope: no se
 * llama al modelo.
 */
export declare function puedeEjecutar(config: Pick<ConfigEfectiva, "activo" | "topeGastoDiaMicros"> & {
    modelo?: string;
}, gastoHoyMicros: number): {
    ok: true;
} | {
    ok: false;
    motivo: MotivoParada;
};
/** Lo que se le dice a la persona cuando el agente no trabaja. */
export declare function mensajeDeParada(motivo: MotivoParada, modelo?: string): string;
/** Cabecera del bloque de instrucciones de Control Center dentro del texto que recibe el modelo. */
export declare const CABECERA_INSTRUCCIONES = "Instrucciones de este proceso. Si alguna choca con el formato de salida o con las reglas de arriba, mandan el formato y las reglas:";
/**
 * El texto de sistema que recibe el modelo: el del agente (en el código de la app) y, si las hay, las instrucciones
 * de Control Center debajo. Sin instrucciones, es exactamente el del agente: el primer día nada cambia.
 */
export declare function componerSistema(p: {
    base: string;
    instrucciones: string;
}): string;
/**
 * Coste estimado de una llamada en micros (millonésimas de euro), redondeado hacia arriba. Sin precio o sin el uso
 * que informa la pasarela, null: no se inventa. Es estimado: Lovable cobra en créditos del espacio.
 */
export declare function costeMicros(uso: {
    entrada: number | null;
    salida: number | null;
} | null, precio: ConfigAgente["precio"]): number | null;
/** El mensaje de un error para el rastro y la pantalla, en una línea y corto. */
export declare function mensajeDeError(error: unknown): string;
/** Cómo salió una propuesta: se usó tal cual, se usó con cambios o no se usó. */
export type ResultadoPropuesta = "acierto" | "corregida" | "rechazada";
export declare const RESULTADOS: readonly ResultadoPropuesta[];
/** «revision»: lo que decidió la persona al revisarla. «despues»: lo que confirman más tarde los datos de la app. */
export type Etapa = "revision" | "despues";
/** Qué es un acierto para un agente y qué campos de su propuesta puede corregir una persona. */
export type Exito = {
    queEsUnAcierto: string;
    campos: readonly string[];
};
/** La medida de una decisión: va con el rastro de la decisión, en sus columnas propias. */
export type Medida = {
    resultado: ResultadoPropuesta;
    etapa?: Etapa;
    /** Para una propuesta de varias filas: cuántas estaban bien y cuántas había. */
    aciertos?: number;
    total?: number;
    camposCorregidos?: readonly string[];
    /** La opinión de quien revisó, sin nombres de personas. Vacío cuenta como sin comentario. */
    comentario?: string | null;
    /**
     * Cómo dejó la persona los campos que corrigió ({ campo: valor }), para saber qué era lo correcto (GRL-1089). Sin
     * datos personales: quítalos aquí como en el rastro. `compararPropuesta` lo da hecho.
     */
    valorFinal?: Record<string, unknown> | null;
};
/** Tamaño máximo del valor final, en caracteres de JSON (la base admite hasta unos 20 kB). */
export declare const MAX_VALOR_FINAL = 15000;
export declare const MAX_COMENTARIO = 2000;
/** Comprueba la definición de éxito de un agente. Devuelve el motivo del error o null si vale. */
export declare function errorDeExito(exito: Exito | undefined): string | null;
/** Las columnas de agente_decision para una medida, ya comprobada. Lanza un Error en español si no vale. */
export declare function columnasDeMedida(medida: Medida): Record<string, unknown>;
/**
 * Compara lo que propuso el agente con lo que quedó al final, campo a campo. Sin final, la propuesta no se usó:
 * «rechazada». Si coincide en todos los campos, «acierto»; si no, «corregida» con los campos que cambiaron y, en
 * `valorFinal`, cómo quedaron esos campos (GRL-1089). Se pasa tal cual a la medida de `registrarDecision`.
 */
export declare function compararPropuesta(propuesto: Record<string, unknown>, final: Record<string, unknown> | null, campos: readonly string[]): {
    resultado: ResultadoPropuesta;
    camposCorregidos: string[];
    valorFinal: Record<string, unknown> | null;
};
