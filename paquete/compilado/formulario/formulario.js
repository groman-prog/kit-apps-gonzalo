import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// Formulario común (GRL-837, ficha «Formulario»; guía FO1 a FO8 y FO13). Sin dependencias: la app pone sus campos
// (los de shadcn, o los nativos) y el kit pone el orden, las comprobaciones, el botón y los avisos.
import { useCallback, useEffect, useId, useMemo, useRef, useState, } from "react";
import { createPortal } from "react-dom";
import { erroresVisibles, hayErrores, iguales, primerError } from "./logica.js";
const MENSAJE_ERROR = "No se ha podido guardar. Revisa la conexión y vuelve a probar.";
export function useFormulario({ iniciales, comprobar, alGuardar, reiniciarAlGuardar = true }) {
    const [base, setBase] = useState(iniciales);
    const [valores, setValores] = useState(iniciales);
    const [tocados, setTocados] = useState(() => new Set());
    const [enviado, setEnviado] = useState(false);
    const [estado, setEstado] = useState("quieto");
    const [mensajeError, setMensajeError] = useState(null);
    const formulario = useRef(null);
    const temporizador = useRef(null);
    const montado = useRef(true);
    const hayCambios = useMemo(() => !iguales(valores, base), [valores, base]);
    // Si llegan otros valores guardados (por ejemplo, al abrir otra ficha) y no hay nada a medias, se recargan.
    const inicialesPrevios = useRef(iniciales);
    useEffect(() => {
        if (iguales(inicialesPrevios.current, iniciales))
            return;
        inicialesPrevios.current = iniciales;
        if (hayCambios)
            return;
        setBase(iniciales);
        setValores(iniciales);
        setTocados(new Set());
        setEnviado(false);
    }, [iniciales, hayCambios]);
    useEffect(() => {
        montado.current = true;
        return () => {
            montado.current = false;
            if (temporizador.current)
                clearTimeout(temporizador.current);
        };
    }, []);
    const todos = useMemo(() => (comprobar ? comprobar(valores) : {}), [comprobar, valores]);
    const errores = useMemo(() => erroresVisibles(todos, tocados, enviado), [todos, tocados, enviado]);
    const cambiar = useCallback((campo, valor) => {
        setValores((v) => ({ ...v, [campo]: valor }));
        setEstado((e) => (e === "guardado" || e === "error" ? "quieto" : e));
    }, []);
    const salir = useCallback((campo) => {
        setTocados((t) => (t.has(campo) ? t : new Set([...t, campo])));
    }, []);
    const enfocarPrimerError = useCallback((errs) => {
        const form = formulario.current;
        if (!form)
            return;
        const orden = Array.from(form.querySelectorAll("[data-campo]")).map((el) => el.dataset.campo ?? "");
        const campo = primerError(errs, orden);
        if (!campo)
            return;
        requestAnimationFrame(() => {
            const caja = form.querySelector(`[data-campo="${CSS.escape(campo)}"]`);
            const control = caja?.querySelector("input, select, textarea, button, [tabindex]") ?? caja;
            control?.focus();
        });
    }, []);
    const enviar = useCallback(async (e) => {
        e?.preventDefault();
        if (estado === "guardando")
            return false;
        setEnviado(true);
        const errs = comprobar ? comprobar(valores) : {};
        if (hayErrores(errs)) {
            enfocarPrimerError(errs);
            return false;
        }
        setEstado("guardando");
        setMensajeError(null);
        try {
            await alGuardar(valores);
            if (!montado.current)
                return true;
            if (reiniciarAlGuardar) {
                setBase(valores);
                setTocados(new Set());
                setEnviado(false);
            }
            setEstado("guardado");
            if (temporizador.current)
                clearTimeout(temporizador.current);
            temporizador.current = setTimeout(() => montado.current && setEstado((s) => (s === "guardado" ? "quieto" : s)), 2500);
            return true;
        }
        catch (err) {
            if (!montado.current)
                return false;
            setEstado("error");
            setMensajeError(err instanceof Error && err.message ? err.message : MENSAJE_ERROR);
            return false;
        }
    }, [alGuardar, comprobar, enfocarPrimerError, estado, reiniciarAlGuardar, valores]);
    const descartar = useCallback(() => {
        setValores(base);
        setTocados(new Set());
        setEnviado(false);
        setEstado("quieto");
        setMensajeError(null);
    }, [base]);
    const propsFormulario = useMemo(() => ({
        ref: (el) => {
            formulario.current = el;
        },
        noValidate: true,
        onSubmit: (e) => void enviar(e),
    }), [enviar]);
    return { valores, errores, estado, hayCambios, mensajeError, cambiar, salir, enviar, descartar, propsFormulario };
}
export function Campo({ nombre, etiqueta, ayuda, error, opcional, obligatorio, className = "", children, }) {
    const id = useId();
    const idAyuda = `${id}-ayuda`;
    const idError = `${id}-error`;
    const describe = [error ? idError : null, ayuda ? idAyuda : null].filter(Boolean).join(" ") || undefined;
    return (_jsxs("div", { "data-kit": "campo", "data-campo": nombre, className: `flex min-w-0 flex-col gap-1 ${className}`, children: [_jsxs("label", { htmlFor: id, className: "text-sm font-medium text-foreground", children: [etiqueta, opcional ? _jsx("span", { className: "font-normal text-muted-foreground", children: " (opcional)" }) : null] }), children({ id, name: nombre, "aria-invalid": error ? true : undefined, "aria-describedby": describe, required: obligatorio || undefined }), ayuda ? (_jsx("p", { id: idAyuda, className: "text-sm text-muted-foreground", children: ayuda })) : null, error ? (_jsxs("p", { id: idError, className: "flex items-start gap-1 text-sm text-destructive", children: [_jsx(IconoAviso, {}), _jsx("span", { children: error })] })) : null] }));
}
/** Clase de un campo nativo con las medidas comunes: 32 px en escritorio, 44 px y texto de 16 px en el móvil (FO7). */
export const claseControl = "h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50 max-sm:h-11 max-sm:text-base";
function IconoAviso() {
    return (_jsxs("svg", { "aria-hidden": "true", viewBox: "0 0 24 24", className: "mt-0.5 size-4 shrink-0", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: [_jsx("circle", { cx: "12", cy: "12", r: "10" }), _jsx("path", { d: "M12 8v4" }), _jsx("path", { d: "M12 16h.01" })] }));
}
// ---- Botón Guardar: «Guardar», «Guardando…» y «Guardado» (FO8) ----
export const TEXTOS_GUARDAR = {
    quieto: "Guardar",
    guardando: "Guardando…",
    guardado: "Guardado",
    error: "Guardar",
};
export function BotonGuardar({ estado, hayCambios, etiqueta = "Guardar", className = "", }) {
    const texto = estado === "quieto" || estado === "error" ? etiqueta : TEXTOS_GUARDAR[estado];
    return (_jsxs("button", { type: "submit", "data-kit": "boton-guardar", "data-estado": estado, "aria-disabled": !hayCambios || estado === "guardando" || undefined, disabled: (!hayCambios && estado !== "guardado") || estado === "guardando", className: `inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed max-sm:h-11 ${className}`, onClick: (e) => {
            if (estado === "guardando" || estado === "guardado")
                e.preventDefault();
        }, children: [texto, _jsx("span", { className: "sr-only", "aria-live": "polite", children: estado === "guardado" ? "Cambios guardados" : "" })] }));
}
/** Error al guardar, debajo del botón y con lo escrito intacto. */
export function ErrorGuardar({ mensaje }) {
    if (!mensaje)
        return null;
    return (_jsxs("p", { role: "alert", className: "flex items-start gap-1 text-sm text-destructive", children: [_jsx(IconoAviso, {}), _jsx("span", { children: mensaje })] }));
}
// ---- Avisos: cambios sin guardar (FO8) y confirmar al borrar (FO13) ----
/** Pide confirmación al cerrar la pestaña con cambios sin guardar (el aviso del navegador no admite texto propio). */
export function useAvisoAlCerrar(hayCambios) {
    useEffect(() => {
        if (!hayCambios)
            return;
        const aviso = (e) => {
            e.preventDefault();
            e.returnValue = "";
        };
        window.addEventListener("beforeunload", aviso);
        return () => window.removeEventListener("beforeunload", aviso);
    }, [hayCambios]);
}
export function DialogoAviso({ abierto, titulo, texto, confirmar, cancelar = "Cancelar", peligro, alConfirmar, alCancelar, }) {
    const idTitulo = useId();
    const idTexto = useId();
    const botonCancelar = useRef(null);
    const panel = useRef(null);
    const previo = useRef(null);
    useEffect(() => {
        if (!abierto)
            return;
        previo.current = document.activeElement;
        botonCancelar.current?.focus();
        const tecla = (e) => {
            if (e.key === "Escape") {
                e.stopPropagation();
                alCancelar();
            }
            if (e.key === "Tab" && panel.current) {
                const focos = Array.from(panel.current.querySelectorAll("button"));
                const [primero, ultimo] = [focos[0], focos[focos.length - 1]];
                if (e.shiftKey && document.activeElement === primero) {
                    e.preventDefault();
                    ultimo?.focus();
                }
                else if (!e.shiftKey && document.activeElement === ultimo) {
                    e.preventDefault();
                    primero?.focus();
                }
            }
        };
        document.addEventListener("keydown", tecla, true);
        return () => {
            document.removeEventListener("keydown", tecla, true);
            previo.current?.focus?.();
        };
    }, [abierto, alCancelar]);
    if (!abierto || typeof document === "undefined")
        return null;
    return createPortal(_jsx("div", { "data-kit": "dialogo-aviso", className: "fixed inset-0 z-50 flex items-end justify-center bg-foreground/10 p-4 sm:items-center", children: _jsxs("div", { ref: panel, role: "alertdialog", "aria-modal": "true", "aria-labelledby": idTitulo, "aria-describedby": texto ? idTexto : undefined, className: "flex w-full max-w-md flex-col gap-3 rounded-md border border-border bg-background p-4 text-foreground", children: [_jsx("h2", { id: idTitulo, className: "text-base font-semibold", children: titulo }), texto ? (_jsx("div", { id: idTexto, className: "text-sm text-muted-foreground", children: texto })) : null, _jsxs("div", { className: "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", children: [_jsx("button", { ref: botonCancelar, type: "button", className: "inline-flex h-8 items-center justify-center rounded-md border border-border bg-background px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-sm:h-11", onClick: alCancelar, children: cancelar }), _jsx("button", { type: "button", className: `inline-flex h-8 items-center justify-center rounded-md px-3 text-sm font-medium hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-sm:h-11 ${peligro ? "bg-destructive/10 text-destructive hover:bg-destructive/20" : "bg-primary text-primary-foreground"}`, onClick: alConfirmar, children: confirmar })] })] }) }), document.body);
}
/** El aviso de «Tienes cambios sin guardar», con sus textos fijos (FO8). */
export function AvisoCambiosSinGuardar({ abierto, alSeguir, alSalir }) {
    return (_jsx(DialogoAviso, { abierto: abierto, titulo: "Tienes cambios sin guardar", texto: "Si sales ahora, se pierden.", cancelar: "Seguir editando", confirmar: "Salir sin guardar", peligro: true, alCancelar: alSeguir, alConfirmar: alSalir }));
}
