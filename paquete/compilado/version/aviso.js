import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// Aviso de versión nueva (GRL-556, GRL-1003). La app lo pone una vez en su marco (la parte con sesión):
//   <AvisoVersionNueva />
// Mira el HTML publicado al abrir, cada 5 minutos con la pestaña a la vista y al volver a ella. Si cambia, enseña
// un aviso fijo y discreto con «Recargar». Nunca recarga sola: así nadie pierde lo que está escribiendo.
import { useCallback, useEffect, useRef, useState } from "react";
import { CADA_CUANTO_MS, TEXTOS_VERSION, esTrozoQueNoCarga, hayVersionNueva, huellaVersion, puedeRecargarSola, tocaComprobar, } from "./logica.js";
/** Pide el HTML publicado sin caché. */
export const leerHtmlPublicado = async (direccion) => {
    const respuesta = await fetch(direccion, { cache: "no-store", credentials: "same-origin", headers: { Accept: "text/html" } });
    if (!respuesta.ok)
        throw new Error(`Respuesta ${respuesta.status}`);
    return respuesta.text();
};
/** `true` cuando el servidor ya sirve una versión distinta de la que tiene abierta el navegador. */
export function useVersionNueva({ direccion = "/", cadaMs = CADA_CUANTO_MS, leer = leerHtmlPublicado } = {}) {
    const [hayNueva, setHayNueva] = useState(false);
    // undefined: aún no se sabe qué versión se cargó. null: no tiene huella (desarrollo), nunca avisa.
    const cargada = useRef(undefined);
    const ultima = useRef(null);
    const enCurso = useRef(false);
    const comprobar = useCallback(async () => {
        if (enCurso.current)
            return;
        enCurso.current = true;
        ultima.current = Date.now();
        try {
            const huella = huellaVersion(await leer(direccion));
            if (cargada.current === undefined)
                cargada.current = huella;
            else if (hayVersionNueva(cargada.current, huella))
                setHayNueva(true);
        }
        catch {
            // Sin conexión o el servidor no contesta: se intentará la próxima vez, sin avisar de nada.
        }
        finally {
            enCurso.current = false;
        }
    }, [direccion, leer]);
    useEffect(() => {
        if (hayNueva)
            return;
        if (cargada.current === undefined)
            void comprobar();
        const reloj = window.setInterval(() => {
            if (document.visibilityState === "visible")
                void comprobar();
        }, cadaMs);
        const alVolver = () => {
            if (document.visibilityState === "visible" && tocaComprobar(ultima.current, Date.now()))
                void comprobar();
        };
        document.addEventListener("visibilitychange", alVolver);
        return () => {
            window.clearInterval(reloj);
            document.removeEventListener("visibilitychange", alVolver);
        };
    }, [cadaMs, comprobar, hayNueva]);
    return hayNueva;
}
const IconoRecargar = () => (_jsxs("svg", { xmlns: "http://www.w3.org/2000/svg", width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false", className: "size-4 shrink-0", children: [_jsx("path", { d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" }), _jsx("path", { d: "M21 3v5h-5" }), _jsx("path", { d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" }), _jsx("path", { d: "M8 16H3v5" })] }));
/** Aviso fijo abajo a la derecha (abajo a lo ancho en el móvil). No tapa el trabajo ni se va solo. */
export function AvisoVersionNueva({ className = "", forzar = false, alRecargar, ...opciones }) {
    const hayNueva = useVersionNueva(opciones);
    if (!hayNueva && !forzar)
        return null;
    return (_jsxs("div", { role: "status", "aria-live": "polite", "data-kit": "version-nueva", className: `fixed inset-x-3 bottom-3 z-50 flex items-center gap-3 rounded-md border border-border bg-background p-3 text-sm text-foreground sm:inset-x-auto sm:right-4 sm:bottom-4 sm:max-w-sm ${className}`, children: [_jsx(IconoRecargar, {}), _jsx("span", { className: "min-w-0 flex-1", children: TEXTOS_VERSION.aviso }), _jsx("button", { type: "button", onClick: alRecargar ?? (() => window.location.reload()), className: "inline-flex h-8 shrink-0 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-sm:h-11", children: TEXTOS_VERSION.recargar })] }));
}
const CLAVE_RECARGA = "kit-version-recarga";
function ventana() {
    return typeof window === "undefined" ? undefined : window;
}
/**
 * Si el fallo es de un trozo de la app que ya no existe (justo después de publicar), recarga una sola vez y
 * devuelve `true`. Si ya recargó hace poco, devuelve `false` y deja que la app enseñe su error y el aviso.
 * La pantalla de error de la app puede llamarla con el error que recibe.
 */
export function recargarSiTrozoQueNoCarga(error, dondeEstoy = ventana) {
    const w = dondeEstoy();
    return !!w && esTrozoQueNoCarga(error) && recargarUnaVez(w);
}
function recargarUnaVez(w) {
    try {
        const guardada = w.sessionStorage.getItem(CLAVE_RECARGA);
        const ahora = Date.now();
        if (!puedeRecargarSola(guardada === null ? null : Number(guardada), ahora))
            return false;
        w.sessionStorage.setItem(CLAVE_RECARGA, String(ahora));
    }
    catch {
        // Sin almacenamiento (modo privado estricto): mejor no recargar que entrar en bucle.
        return false;
    }
    w.location.reload();
    return true;
}
let instalada = false;
/** Escucha los trozos que no cargan (aviso de Vite y promesas sin atrapar). Se llama una vez, desde __root.tsx. */
export function instalarRecargaPorTrozo(dondeEstoy = ventana) {
    const w = dondeEstoy();
    if (instalada || !w)
        return;
    instalada = true;
    // Vite lo lanza cuando no puede precargar un trozo: siempre es un trozo de una versión que ya no está.
    w.addEventListener("vite:preloadError", (evento) => {
        if (recargarUnaVez(w))
            evento.preventDefault();
    });
    w.addEventListener("unhandledrejection", (evento) => {
        recargarSiTrozoQueNoCarga(evento.reason, dondeEstoy);
    });
}
