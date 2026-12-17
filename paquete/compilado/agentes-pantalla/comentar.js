import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// «Comentar la propuesta» (GRL-1012): botón y diálogo comunes para que quien revisa lo que propone un agente de IA
// deje su opinión. Controlado: la app guarda el texto en su estado y lo manda con la decisión
// (registrarDecision(…, { comentario })). Es un cambio importante (texto): botón Guardar y aviso de cambios sin
// guardar al cerrar (FO8).
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AvisoCambiosSinGuardar, claseControl } from "../formulario/formulario.js";
import { MAX_COMENTARIO_PANTALLA, TEXTOS_COMENTAR, abrirAlPedir, errorComentario, limpiarComentario, resumenComentario, } from "./logica.js";
const BOTON = "inline-flex h-8 items-center justify-center rounded-md border border-border bg-background px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 max-sm:h-11";
const BOTON_PRINCIPAL = "inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 max-sm:h-11";
export function ComentarPropuesta({ valor, alCambiar, disabled, className = "", pedir = false }) {
    const [abierto, setAbierto] = useState(false);
    const [pedido, setPedido] = useState(false);
    const pedirAntes = useRef(pedir);
    const [borrador, setBorrador] = useState(valor);
    const [avisoSalir, setAvisoSalir] = useState(false);
    const idTitulo = useId();
    const idCampo = useId();
    const idAyuda = useId();
    const idError = useId();
    const campo = useRef(null);
    const boton = useRef(null);
    const hayCambios = limpiarComentario(borrador) !== limpiarComentario(valor);
    const error = errorComentario(borrador);
    const guardado = limpiarComentario(valor);
    const abrir = () => {
        setBorrador(valor);
        setPedido(false);
        setAbierto(true);
    };
    const cerrar = () => {
        setAbierto(false);
        setPedido(false);
        setAvisoSalir(false);
        boton.current?.focus();
    };
    const pedirCerrar = () => (hayCambios ? setAvisoSalir(true) : cerrar());
    const guardar = (texto) => {
        if (errorComentario(texto))
            return;
        alCambiar(limpiarComentario(texto));
        cerrar();
    };
    useEffect(() => {
        const antes = pedirAntes.current;
        pedirAntes.current = pedir;
        if (disabled || !abrirAlPedir(antes, pedir, valor))
            return;
        setBorrador("");
        setPedido(true);
        setAbierto(true);
    }, [pedir, valor, disabled]);
    useEffect(() => {
        if (!abierto)
            return;
        campo.current?.focus();
        const tecla = (e) => {
            if (e.key === "Escape" && !avisoSalir) {
                e.stopPropagation();
                pedirCerrar();
            }
        };
        document.addEventListener("keydown", tecla, true);
        return () => document.removeEventListener("keydown", tecla, true);
    });
    return (_jsxs("div", { "data-kit": "comentar-propuesta", className: `flex min-w-0 flex-col gap-1 ${className}`, children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx("button", { ref: boton, type: "button", className: BOTON, disabled: disabled, onClick: abrir, children: guardado ? TEXTOS_COMENTAR.cambiar : TEXTOS_COMENTAR.boton }), guardado ? (_jsxs("p", { className: "min-w-0 truncate text-sm text-muted-foreground", title: guardado, children: [TEXTOS_COMENTAR.guardado, " ", resumenComentario(guardado)] })) : null] }), abierto && typeof document !== "undefined"
                ? createPortal(_jsx("div", { "data-kit": "dialogo-comentar", className: "fixed inset-0 z-50 flex items-end justify-center bg-foreground/10 p-4 sm:items-center", children: _jsxs("div", { role: "dialog", "aria-modal": "true", "aria-labelledby": idTitulo, className: "flex w-full max-w-md flex-col gap-3 rounded-md border border-border bg-background p-4 text-foreground", children: [_jsx("h2", { id: idTitulo, className: "text-base font-semibold", children: pedido ? TEXTOS_COMENTAR.tituloPedir : TEXTOS_COMENTAR.titulo }), _jsxs("div", { className: "flex flex-col gap-1", children: [_jsx("label", { htmlFor: idCampo, className: "text-sm font-medium text-foreground", children: TEXTOS_COMENTAR.etiqueta }), _jsx("p", { id: idAyuda, className: "text-sm text-muted-foreground", children: pedido ? TEXTOS_COMENTAR.ayudaPedir : TEXTOS_COMENTAR.ayuda }), _jsx("textarea", { ref: campo, id: idCampo, rows: 4, value: borrador, maxLength: MAX_COMENTARIO_PANTALLA + 200, "aria-describedby": error ? `${idAyuda} ${idError}` : idAyuda, "aria-invalid": error ? true : undefined, className: `${claseControl} h-auto min-h-24 py-2 max-sm:h-auto`, onChange: (e) => setBorrador(e.target.value) }), error ? (_jsx("p", { id: idError, className: "text-sm text-destructive", children: error })) : null] }), _jsxs("div", { className: "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", children: [guardado ? (_jsx("button", { type: "button", className: `${BOTON} sm:mr-auto`, onClick: () => guardar(""), children: TEXTOS_COMENTAR.quitar })) : null, _jsx("button", { type: "button", className: BOTON, onClick: pedirCerrar, children: pedido ? TEXTOS_COMENTAR.cerrarPedir : TEXTOS_COMENTAR.cancelar }), _jsx("button", { type: "button", className: BOTON_PRINCIPAL, disabled: !hayCambios || Boolean(error), onClick: () => guardar(borrador), children: TEXTOS_COMENTAR.guardar })] })] }) }), document.body)
                : null, _jsx(AvisoCambiosSinGuardar, { abierto: avisoSalir, alSeguir: () => setAvisoSalir(false), alSalir: cerrar })] }));
}
