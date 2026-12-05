export type Errores<V> = Partial<Record<keyof V & string, string>>;
export type Comprobar<V> = (valores: V) => Errores<V>;
/** Errores que se enseñan: solo los de campos que ya se han dejado o, tras enviar, todos (FO5). */
export declare function erroresVisibles<V>(errores: Errores<V>, tocados: ReadonlySet<string>, enviado: boolean): Errores<V>;
/** Primer campo con error, en el orden en que salen en pantalla. */
export declare function primerError<V>(errores: Errores<V>, orden: readonly string[]): string | null;
export declare const hayErrores: <V>(errores: Errores<V>) => boolean;
/** Compara valores de formulario sin importar el orden de las claves. */
export declare function iguales(a: unknown, b: unknown): boolean;
export declare const obligatorio: (valor: unknown, que: string) => string | undefined;
export declare function correoValido(valor: string): string | undefined;
export declare function numeroEntre(valor: string, min: number | null, max: number | null): string | undefined;
