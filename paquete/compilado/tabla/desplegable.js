import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// Panel desplegable de la tabla (menús «Filtros», «Ordenar», «Agrupar» y «Columnas»). Sin dependencias: se abre
// pegado a su botón, cabe en 390 px (MO10), se cierra con Esc o pulsando fuera y devuelve el foco al botón (BO9).
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
export const claseBoton = "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-sm max-sm:h-11 max-sm:min-w-11 text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 aria-expanded:bg-muted";
export const claseBotonActivo = "border-ring";
export const claseBotonPlano = "inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 text-sm max-sm:h-11 max-sm:min-w-11 text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40";
export const claseCampo = "h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring max-sm:h-11 max-sm:text-base";
export function useDesplegable() {
    const [abierto, setAbierto] = useState(false);
    const boton = useRef(null);
    const cerrar = useCallback((devolverFoco = true) => {
        setAbierto(false);
        if (devolverFoco)
            requestAnimationFrame(() => boton.current?.focus());
    }, []);
    return { abierto, setAbierto, boton, cerrar };
}
export function Desplegable({ abierto, ancla, alCerrar, titulo, ancho = 320, children, }) {
    const panel = useRef(null);
    const idTitulo = useId();
    const [pos, setPos] = useState(null);
    useLayoutEffect(() => {
        if (!abierto)
            return;
        const colocar = () => {
            const r = ancla.current?.getBoundingClientRect();
            if (!r)
                return;
            const margen = 8;
            const w = Math.min(ancho, window.innerWidth - 2 * margen);
            const left = Math.max(margen, Math.min(r.left, window.innerWidth - w - margen));
            const abajo = window.innerHeight - r.bottom - margen;
            const arriba = r.top - margen;
            const haciaArriba = abajo < 240 && arriba > abajo;
            const maxHeight = Math.max(160, (haciaArriba ? arriba : abajo) - 4);
            const top = haciaArriba ? Math.max(margen, r.top - 4 - Math.min(maxHeight, panel.current?.scrollHeight ?? maxHeight)) : r.bottom + 4;
            setPos({ top, left, maxHeight, width: w });
        };
        colocar();
        window.addEventListener("resize", colocar);
        window.addEventListener("scroll", colocar, true);
        return () => {
            window.removeEventListener("resize", colocar);
            window.removeEventListener("scroll", colocar, true);
        };
    }, [abierto, ancla, ancho]);
    useEffect(() => {
        if (!abierto)
            return;
        const primero = panel.current?.querySelector("[data-autofoco]") ?? panel.current?.querySelector("input, select, button, [tabindex='0']");
        primero?.focus();
        const fuera = (e) => {
            const t = e.target;
            if (panel.current?.contains(t) || ancla.current?.contains(t))
                return;
            alCerrar(false);
        };
        const tecla = (e) => {
            if (e.key === "Escape") {
                e.stopPropagation();
                alCerrar(true);
            }
        };
        document.addEventListener("pointerdown", fuera);
        document.addEventListener("keydown", tecla);
        return () => {
            document.removeEventListener("pointerdown", fuera);
            document.removeEventListener("keydown", tecla);
        };
    }, [abierto, alCerrar, ancla]);
    if (!abierto || typeof document === "undefined")
        return null;
    return createPortal(_jsxs("div", { ref: panel, role: "dialog", "aria-labelledby": idTitulo, "data-kit": "desplegable", className: "fixed z-50 flex flex-col overflow-hidden rounded-md border border-border bg-popover text-popover-foreground", style: pos ? { top: pos.top, left: pos.left, maxHeight: pos.maxHeight, width: pos.width } : { visibility: "hidden" }, children: [_jsx("h2", { id: idTitulo, className: "shrink-0 px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground", children: titulo }), _jsx("div", { className: "min-h-0 overflow-y-auto px-1 pb-1", children: children })] }), document.body);
}
