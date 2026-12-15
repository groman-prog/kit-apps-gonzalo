import { type ReactNode } from "react";
import { type FranjaRespuestas, type PendienteRespuesta } from "./franja.js";
export interface PropsEnlaceRespuesta {
    franja: FranjaRespuestas;
    className: string;
    onClick: () => void;
    children: ReactNode;
}
export interface PropsAvisoRespuestaReporte {
    /** La ruta de ahora (pathname): se vuelve a mirar al cambiar de pantalla. */
    ruta: string;
    /** Lee lo sin leer: `pendientesDeAvisos(...)` o `pendientesDeReportes(...)`. */
    leerPendientes: () => Promise<PendienteRespuesta[]>;
    /**
     * El enlace con el router de la app. Con `franja.reporteId`, al hilo de ese reporte; sin él, a «Mis reportes».
     * Tiene que pasar `className`, `onClick` y `children` tal cual.
     */
    enlace: (props: PropsEnlaceRespuesta) => ReactNode;
    /** Dónde está «Mis reportes» (ahí no sale). Por defecto, "/reportes". */
    rutaReportes?: string;
    /** Prefijo de las claves del navegador. Por defecto, "avisos-respuesta". */
    clave?: string;
    /**
     * Solo para apps sin tabla `notificacion` (lo sin leer sale de `tieneNovedad`): «Ver respuesta» lo recuerda en este
     * navegador para que la franja no vuelva por la misma respuesta. Con avisos, abrir el hilo ya los marca leídos.
     */
    recordarAlVer?: boolean;
    /** Márgenes según el marco de la app. */
    className?: string;
    /** Para apps con varios idiomas: traduce la clave en español (TEXTOS_FRANJA) con sus valores (`{n}`). */
    traducir?: (texto: string, valores?: Record<string, string | number>) => string;
}
export declare function AvisoRespuestaReporte({ ruta, leerPendientes, enlace, rutaReportes, clave, recordarAlVer, className, traducir, }: PropsAvisoRespuestaReporte): import("react").JSX.Element | null;
