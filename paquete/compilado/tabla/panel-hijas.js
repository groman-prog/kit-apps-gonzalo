import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// Panel de las filas hijas en el móvil (GRL-1054). En una pantalla estrecha no caben las líneas debajo del pedido,
// así que se abren aquí, a pantalla completa (ES8), con «Volver» siempre visible y Esc para cerrar (PR3). Cada hija
// es un bloque con el nombre de la columna y su valor, editable igual que en la tabla. Excepción a TA6 aprobada por
// Gonzalo el 15 dic 2026: en el móvil, panel en vez de filas anidadas.
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { claseBotonPlano } from "./desplegable.js";
export function PanelHijas({ titulo, hijas, alCerrar, }) {
    const idTitulo = useId();
    const panel = useRef(null);
    const volver = useRef(null);
    useEffect(() => {
        // Al abrir, el foco va a «Volver»; al cerrar, vuelve a donde estaba (el chevron de la fila).
        const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        volver.current?.focus();
        const desplazamiento = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = desplazamiento;
            antes?.focus();
        };
    }, []);
    const tecla = (e) => {
        if (e.key === "Escape") {
            e.stopPropagation();
            alCerrar();
            return;
        }
        if (e.key !== "Tab")
            return;
        // El foco no sale del panel mientras está abierto.
        const enfocables = Array.from(panel.current?.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])") ?? []).filter((el) => !el.hasAttribute("disabled"));
        if (enfocables.length === 0)
            return;
        const primero = enfocables[0];
        const ultimo = enfocables[enfocables.length - 1];
        if (e.shiftKey && document.activeElement === primero) {
            e.preventDefault();
            ultimo.focus();
        }
        else if (!e.shiftKey && document.activeElement === ultimo) {
            e.preventDefault();
            primero.focus();
        }
    };
    if (typeof document === "undefined")
        return null;
    return createPortal(_jsxs("div", { ref: panel, role: "dialog", "aria-modal": "true", "aria-labelledby": idTitulo, "data-kit": "panel-hijas", className: "fixed inset-0 z-50 flex flex-col bg-background text-foreground", onKeyDown: tecla, 
        // Un control de la app marcado con `data-cierra-panel` (por ejemplo, «Asignar…», que abre otro panel) cierra este,
        // después de que el control haga lo suyo.
        onClickCapture: (e) => {
            if (e.target instanceof Element && e.target.closest("[data-cierra-panel]"))
                setTimeout(alCerrar, 0);
        }, children: [_jsxs("div", { className: "flex h-12 shrink-0 items-center gap-2 border-b border-border px-2", children: [_jsx("button", { ref: volver, type: "button", className: claseBotonPlano, onClick: alCerrar, children: "Volver" }), _jsx("h2", { id: idTitulo, className: "min-w-0 truncate text-sm font-medium", children: titulo })] }), _jsx("ul", { className: "min-h-0 flex-1 overflow-y-auto px-4 pb-4", children: hijas.map((h) => (_jsxs("li", { "data-hija": h.id, className: "pt-4", children: [_jsx("h3", { className: "text-sm font-medium", children: h.alAbrir ? (_jsx("button", { type: "button", className: "-mx-1 flex min-h-11 items-center rounded-sm px-1 text-left underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring", onClick: () => {
                                    alCerrar();
                                    h.alAbrir?.();
                                }, children: h.nombre })) : (h.nombre) }), _jsx("dl", { className: "mt-1 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 text-sm", children: h.campos.map((c) => (_jsxs("div", { className: "col-span-2 grid min-h-11 grid-cols-subgrid items-center", children: [_jsx("dt", { className: "truncate text-muted-foreground", children: c.titulo }), _jsx("dd", { className: `flex min-w-0 justify-end text-right ${c.derecha ? "tabular-nums" : ""}`, children: c.contenido })] }, c.id))) })] }, h.id))) })] }), document.body);
}
