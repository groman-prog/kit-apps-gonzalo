/**
 * Sesión de mentira (GRL-929): entra en las pantallas de dentro de una app en las pruebas de Playwright, con datos
 * inventados y sin tocar la base de verdad.
 *
 * - Pone en el navegador una sesión inventada de Supabase (nunca una cuenta real) y responde a /auth/v1.
 * - Responde a /rest/v1 con las filas inventadas que se le pasan (filtros, orden y límite: ver consulta.ts) y a
 *   /rest/v1/rpc con los valores que se le pasan.
 * - Corta cualquier otra llamada a Supabase (también el tiempo real), para que nada salga a la base de verdad.
 * - Apunta lo que la app intenta escribir (POST, PATCH, DELETE, RPC) para comprobarlo después.
 *
 * Vive solo en las pruebas (e2e/): nunca se importa desde src/, así que no llega a la app publicada.
 * No cubre lo que la app lee desde el servidor (funciones de servidor): esas pantallas necesitan su propia simulación.
 */
import type { Page } from "@playwright/test";
import { type Fila } from "./consulta.js";
export type UsuarioDeMentira = {
    id: string;
    email: string;
    [clave: string]: unknown;
};
export declare const USUARIO_DE_MENTIRA: UsuarioDeMentira;
/** Lo que la app ha intentado escribir o llamar. */
export type Peticion = {
    metodo: string;
    tipo: "tabla" | "rpc" | "funcion";
    nombre: string;
    cuerpo: unknown;
    url: string;
};
type ValorORespuesta = unknown | ((cuerpo: unknown, url: URL) => unknown);
export type OpcionesSesion = {
    usuario?: UsuarioDeMentira;
    /** Filas inventadas por tabla o vista. Las que no estén, vacías. */
    tablas?: Record<string, Fila[]>;
    /** Respuesta de cada función de la base (rpc): un valor o una función que la calcula. */
    rpc?: Record<string, ValorORespuesta>;
    /** Respuesta de las funciones que no estén en rpc. Por defecto, null. */
    rpcPorDefecto?: unknown;
    /** Respuesta de las funciones de borde (/functions/v1/<nombre>). Por defecto, {}. */
    funciones?: Record<string, ValorORespuesta>;
    /**
     * Qué llamadas son de Supabase. Por defecto, cualquier dirección de fuera de la app cuya ruta empiece por
     * /auth/v1/, /rest/v1/, /functions/v1/, /storage/v1/ o /realtime/v1/, sea cual sea el dominio.
     */
    esSupabase?: (url: URL) => boolean;
};
/** Por defecto: fuera de la app (otro host) y con una ruta de Supabase. */
export declare function pareceSupabase(url: URL, origenApp?: string): boolean;
/** Sesión inventada de Supabase, con un token sin firma que caduca en 2100. */
export declare function crearSesionDeMentira(usuario?: UsuarioDeMentira): {
    access_token: string;
    token_type: string;
    expires_in: number;
    expires_at: number;
    refresh_token: string;
    user: {
        id: string;
        email: string;
        aud: string;
        role: string;
        app_metadata: {};
        user_metadata: {};
    };
};
/**
 * Entra con la sesión de mentira. Llámalo antes del primer page.goto.
 * Devuelve el registro de lo que la app intenta escribir o llamar.
 */
export declare function entrarConSesionDeMentira(page: Page, opciones?: OpcionesSesion): Promise<{
    registro: Peticion[];
}>;
export {};
