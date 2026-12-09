/**
 * Capturas de una pantalla a 390 (móvil) y 1440 (ordenador) de ancho, como pide la Base (GRL-929).
 * Si la pantalla hace scroll dentro de un contenedor, usa un alto mayor para que no salga cortada.
 */
import type { Page } from "@playwright/test";
export declare const ANCHOS_DE_CAPTURA: readonly [390, 1440];
export type OpcionesCaptura = {
    /** Carpeta donde se guardan. Por defecto, capturas/. */
    carpeta?: string;
    /** Anchos. Por defecto, 390 y 1440. */
    anchos?: readonly number[];
    /** Alto de la ventana. Por defecto, 900 (móvil 844). */
    alto?: number;
    /** Espera antes de cada foto: por ejemplo, que se vea un texto. */
    antes?: (page: Page) => Promise<void>;
};
/** Hace las fotos y devuelve las rutas: <carpeta>/<nombre>-390.png y <carpeta>/<nombre>-1440.png. */
export declare function capturar(page: Page, nombre: string, opciones?: OpcionesCaptura): Promise<string[]>;
