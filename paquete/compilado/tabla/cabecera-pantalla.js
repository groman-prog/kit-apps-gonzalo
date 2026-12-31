import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
// Parte de arriba común de las pantallas (GRL-1217, decisión de Gonzalo del 31 dic 2026). Una línea con las pestañas (o el
// nombre, si no hay) y, a la derecha, información, «Más acciones» y un solo botón principal. Debajo, si hace falta, una
// línea del medio con lo propio de la pantalla (contadores que filtran). La barra de la tabla va después.
// No se va al desplazar (Gonzalo, 5 dic 2026) y deja su alto en la variable CSS `--kit-cabecera-alto` para que lo que
// va debajo (la tabla) sepa cuánto queda a la vista.
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Desplegable, useDesplegable } from "./desplegable.js";
import { IconoHecho, IconoInfo, IconoMas, IconoPuntos, IconoVer } from "./iconos.js";
const foco = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";
// 32 px con ratón y 44 px en el móvil y en la tableta (MO1).
const alto = "h-8 max-md:h-11 pointer-coarse:h-11";
const claseSuave = `inline-flex ${alto} shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-background text-sm text-foreground hover:bg-muted aria-expanded:bg-muted disabled:cursor-not-allowed disabled:opacity-50 ${foco}`;
const claseIcono = `${claseSuave} w-8 max-md:w-11 pointer-coarse:w-11`;
const claseFilaMenu = `flex min-h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 max-md:min-h-11 pointer-coarse:min-h-11 ${foco}`;
const MOVIL = "(max-width: 767.98px)";
/** El sitio de la barra del móvil, solo por debajo de 768 px. */
function useRanura(selector) {
    const [estado, setEstado] = useState({ movil: false, ranura: null });
    useLayoutEffect(() => {
        const consulta = window.matchMedia?.(MOVIL);
        if (!consulta)
            return;
        const mirar = () => setEstado({ movil: consulta.matches, ranura: consulta.matches && selector ? document.querySelector(selector) : null });
        mirar();
        consulta.addEventListener("change", mirar);
        return () => consulta.removeEventListener("change", mirar);
    }, [selector]);
    return estado;
}
export function CabeceraPantalla({ titulo, pestanas, activa, alCambiarPestana, info, tituloInfo = "Qué significa cada cosa", masAcciones, principal, medio, ranuraMovil = "[data-kit-ranura='cabecera']", children, className = "", }) {
    const ref = useRef(null);
    const { movil, ranura } = useRanura(ranuraMovil);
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
    const hayPestanas = (pestanas?.length ?? 0) > 0;
    const hayBotones = Boolean(info || masAcciones?.length || principal || children);
    const botones = hayBotones ? (_jsxs("div", { "data-kit": "cabecera-botones", className: `flex shrink-0 items-center gap-1.5 ${ranura ? "ml-auto" : ""}`, children: [info ? _jsx(BotonInfo, { titulo: tituloInfo, children: info }) : null, masAcciones?.length ? _jsx(BotonMasAcciones, { acciones: masAcciones }) : null, children, principal ? _jsx(BotonPrincipal, { accion: principal }) : null] })) : null;
    // En el móvil: el nombre y los botones en una línea (la de «Menú» si la app deja sitio) y las pestañas debajo.
    const lineaNombre = !ranura && (!hayPestanas || movil);
    return (_jsxs("header", { ref: ref, "data-kit": "cabecera-pantalla", className: `sticky top-0 z-20 flex shrink-0 flex-col bg-background ${className}`, children: [lineaNombre ? (_jsxs("div", { className: "flex min-h-12 min-w-0 items-center gap-2", children: [_jsx("h1", { className: "min-w-0 flex-1 truncate text-lg font-semibold", children: titulo }), botones] })) : (_jsx("h1", { className: "sr-only", children: titulo })), hayPestanas ? (_jsxs("div", { className: "flex min-h-12 min-w-0 items-center gap-2", children: [_jsx(Pestanas, { titulo: titulo, pestanas: pestanas, activa: activa ?? pestanas[0].id, alCambiar: alCambiarPestana }), movil ? null : botones] })) : null, medio ? (_jsx("div", { "data-kit": "cabecera-medio", className: "flex min-w-0 items-center gap-1 overflow-x-auto pb-2 [scrollbar-width:none]", children: medio })) : null, ranura && botones ? createPortal(botones, ranura) : null] }));
}
// Cada pestaña puede poner su propia cabecera: al cambiar, la nueva recupera el foco de la pestaña que se ha pulsado.
let focoPendiente = null;
function Pestanas({ titulo, pestanas, activa, alCambiar }) {
    const lista = useRef(null);
    // La pestaña abierta se ve siempre, aunque la línea se deslice de lado.
    useEffect(() => {
        const caja = lista.current;
        const el = caja?.querySelector("[aria-selected='true']");
        if (!caja || !el)
            return;
        if (focoPendiente === activa)
            el.focus({ preventScroll: true });
        focoPendiente = null;
        const c = caja.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        if (r.left < c.left)
            caja.scrollLeft -= c.left - r.left;
        else if (r.right > c.right)
            caja.scrollLeft += r.right - c.right;
    }, [activa]);
    const cambiar = (id) => {
        if (id !== activa)
            focoPendiente = id;
        alCambiar?.(id);
    };
    const tecla = (e) => {
        const botones = Array.from(lista.current?.querySelectorAll("[role='tab']") ?? []);
        const i = botones.indexOf(document.activeElement);
        if (i === -1)
            return;
        const destino = e.key === "ArrowRight" ? (i + 1) % botones.length : e.key === "ArrowLeft" ? (i - 1 + botones.length) % botones.length : e.key === "Home" ? 0 : e.key === "End" ? botones.length - 1 : -1;
        if (destino === -1)
            return;
        e.preventDefault();
        botones[destino].focus();
        cambiar(pestanas[destino].id);
    };
    return (_jsx("div", { ref: lista, role: "tablist", "aria-label": titulo, onKeyDown: tecla, className: "flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]", children: pestanas.map((p) => {
            const abierta = p.id === activa;
            return (_jsxs("button", { type: "button", role: "tab", "aria-selected": abierta, tabIndex: abierta ? 0 : -1, ...p.atributos, className: `inline-flex ${alto} shrink-0 items-center gap-1.5 border-b-2 px-2.5 text-sm whitespace-nowrap ${abierta ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"} ${foco}`, onClick: () => cambiar(p.id), children: [p.titulo, p.contador ? (_jsxs(_Fragment, { children: [_jsx("span", { "aria-hidden": "true", "data-contador-pestana": true, className: "inline-flex min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-medium text-foreground tabular-nums", children: p.contador }), _jsx("span", { className: "sr-only", children: `, ${p.textoContador ?? p.contador}` })] })) : null] }, p.id));
        }) }));
}
function BotonPrincipal({ accion }) {
    return (_jsxs("button", { type: "button", "data-kit": "accion-principal", disabled: accion.deshabilitada, title: accion.ayuda, ...accion.atributos, onClick: accion.alPulsar, className: `inline-flex ${alto} min-w-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium whitespace-nowrap text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring`, children: [accion.icono === undefined ? _jsx(IconoMas, {}) : accion.icono, accion.titulo] }));
}
function BotonInfo({ titulo, children }) {
    const menu = useDesplegable();
    return (_jsxs(_Fragment, { children: [_jsx("button", { ref: menu.boton, type: "button", "data-kit": "cabecera-info", "aria-label": "Informaci\u00F3n", title: titulo, "aria-expanded": menu.abierto, className: claseIcono, onClick: () => menu.setAbierto((a) => !a), children: _jsx(IconoInfo, {}) }), _jsx(Desplegable, { abierto: menu.abierto, ancla: menu.boton, alCerrar: menu.cerrar, titulo: titulo, ancho: 560, children: _jsx("div", { tabIndex: 0, "data-autofoco": true, className: "px-2 pt-1 pb-2 text-sm outline-none", children: children }) })] }));
}
function BotonMasAcciones({ acciones }) {
    const menu = useDesplegable();
    return (_jsxs(_Fragment, { children: [_jsx("button", { ref: menu.boton, type: "button", "data-kit": "cabecera-mas", "aria-label": "M\u00E1s acciones", title: "M\u00E1s acciones", "aria-expanded": menu.abierto, className: claseIcono, onClick: () => menu.setAbierto((a) => !a), children: _jsx(IconoPuntos, {}) }), _jsx(Desplegable, { abierto: menu.abierto, ancla: menu.boton, alCerrar: menu.cerrar, titulo: "M\u00E1s acciones", ancho: 280, children: acciones.map((a) => (_jsxs("button", { type: "button", disabled: a.deshabilitada, title: a.ayuda, ...a.atributos, className: claseFilaMenu, onClick: () => {
                        // El foco vuelve al botón antes de abrir nada, para que una ventana lo devuelva ahí al cerrarse.
                        menu.boton.current?.focus();
                        menu.setAbierto(false);
                        a.alPulsar();
                    }, children: [a.icono, a.titulo] }, a.titulo))) })] }));
}
/** Contadores de la línea del medio: dicen cuántos hay y, al pulsar, dejan solo esos. Pulsar otra vez los quita. */
export function ContadoresPantalla({ etiqueta, contadores, activo, alCambiar, atributos, }) {
    return (_jsx("div", { role: "group", "aria-label": etiqueta, "data-kit": "contadores", ...atributos, className: "flex shrink-0 items-center gap-1", children: contadores.map((c) => {
            const pulsado = activo === c.id;
            return (_jsxs("button", { type: "button", "aria-pressed": pulsado, title: c.ayuda, ...c.atributos, onClick: () => alCambiar(pulsado ? null : c.id), className: `inline-flex ${alto} shrink-0 items-center gap-1.5 rounded-md border px-2 text-sm whitespace-nowrap ${pulsado ? "border-foreground bg-muted font-medium" : "border-transparent hover:bg-muted"} ${foco}`, children: [c.icono, _jsx("span", { "data-contador-valor": true, className: `font-medium tabular-nums ${c.claseValor ?? ""}`, children: c.valor.toLocaleString("es-ES") }), _jsx("span", { children: c.titulo })] }, c.id));
        }) }));
}
/** «Ver» con una sola respuesta (Pendientes, Verificados, Todos…). Va en `acciones` de la tabla. */
export function SelectorVer({ etiqueta = "Ver", valor, opciones, alCambiar, atributos, }) {
    const id = useId();
    return (_jsxs("span", { "data-kit": "ver", className: `inline-flex ${alto} max-w-full min-w-0 items-center gap-1.5 rounded-md border border-border bg-background pl-2.5 text-sm focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring`, children: [_jsx("label", { htmlFor: id, className: "shrink-0 text-muted-foreground", children: etiqueta }), _jsx("select", { id: id, value: valor, onChange: (e) => alCambiar(e.target.value), ...atributos, className: "h-full min-w-0 cursor-pointer rounded-md bg-transparent pr-1 text-sm text-foreground outline-none max-sm:text-base", children: opciones.map((o) => (_jsx("option", { value: o.id, children: o.titulo }, o.id))) })] }));
}
/** «Ver» con varias respuestas que se suman (también los anulados, solo los no servidos…). Va en `acciones` de la tabla. */
export function MenuVer({ opciones, etiqueta = "Ver" }) {
    const menu = useDesplegable();
    const marcadas = opciones.filter((o) => o.marcada).length;
    if (opciones.length === 0)
        return null;
    return (_jsxs(_Fragment, { children: [_jsxs("button", { ref: menu.boton, type: "button", "data-kit": "ver", "aria-expanded": menu.abierto, className: `${claseSuave} px-2.5 ${marcadas ? "border-ring" : ""}`, onClick: () => menu.setAbierto((a) => !a), children: [_jsx(IconoVer, {}), etiqueta, marcadas ? _jsx("span", { className: "tabular-nums", children: marcadas }) : null] }), _jsx(Desplegable, { abierto: menu.abierto, ancla: menu.boton, alCerrar: menu.cerrar, titulo: etiqueta, ancho: 260, children: opciones.map((o) => (_jsxs("button", { type: "button", role: "checkbox", "aria-checked": o.marcada, ...o.atributos, className: claseFilaMenu, onClick: () => o.alCambiar(!o.marcada), children: [_jsx("span", { "aria-hidden": "true", className: `flex size-4 shrink-0 items-center justify-center rounded-sm border ${o.marcada ? "border-primary bg-primary text-primary-foreground" : "border-input"}`, children: o.marcada ? _jsx(IconoHecho, {}) : null }), o.titulo] }, o.id))) })] }));
}
