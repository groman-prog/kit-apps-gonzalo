/** Lo que el kit necesita del cliente de Supabase de la app (apuntar_fallo aún no está en los tipos de Lovable). */
export type ClienteFallos = {
    rpc: (funcion: string, argumentos: Record<string, unknown>) => PromiseLike<{
        error: unknown;
    }>;
};
export type ClienteFallosPantalla = ClienteFallos & {
    auth: {
        getSession: () => PromiseLike<{
            data: {
                session: unknown | null;
            };
        }>;
    };
};
type Ventana = Pick<Window, "addEventListener"> & {
    location: {
        pathname: string;
        origin: string;
    };
};
/** Captura de la pantalla. En la app: `export const { apuntarFalloPantalla, instalarCapturaFallos } = crearCapturaFallos(supabase)`. */
export declare function crearCapturaFallos(cliente: ClienteFallosPantalla, dondeEstoy?: () => Ventana | undefined): {
    apuntarFalloPantalla: (error: unknown) => void;
    instalarCapturaFallos: () => void;
};
/** Captura del servidor. En la app: `export const apuntarFalloServidor = crearApuntadorServidor(supabaseAdmin)`. */
export declare function crearApuntadorServidor(cliente: ClienteFallos): (request: Request, error: unknown) => Promise<void>;
export {};
