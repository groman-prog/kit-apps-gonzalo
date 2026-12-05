import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// Cabecera de la pantalla que no se va al desplazar (Gonzalo, 5 dic 2026). Deja su alto en la variable CSS
// `--kit-cabecera-alto` para que lo que va debajo (la tabla) sepa cuánto queda a la vista.
import { useLayoutEffect, useRef } from "react";
export function CabeceraPantalla({ titulo, children, className = "" }) {
    const ref = useRef(null);
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el)
            return;
        const raiz = document.documentElement;
        const poner = () => raiz.style.setProperty("--kit-cabecera-alto", `${el.offsetHeight}px`);
        poner();
        const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(poner);
        ro?.observe(el);
        return () => {
            ro?.disconnect();
            raiz.style.removeProperty("--kit-cabecera-alto");
        };
    }, []);
    return (_jsxs("header", { ref: ref, "data-kit": "cabecera-pantalla", className: `sticky top-0 z-40 flex min-h-12 items-center gap-2 bg-background py-2 ${className}`, children: [_jsx("h1", { className: "min-w-0 flex-1 truncate text-lg font-semibold", children: titulo }), children ? _jsx("div", { className: "flex shrink-0 items-center gap-1.5", children: children }) : null] }));
}
