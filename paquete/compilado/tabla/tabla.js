import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
// Tabla común de las apps (GRL-837). Hace lo de Compras de Core Arrebola más agrupar y ordenar por varias columnas
// (fichas de GRL-836, reglas TA de docs/guia.md). Compacta: una barra en una línea, filas de 32 px y lo demás dentro
// de los menús. Las cabeceras no se van al desplazar: la de la tabla arriba, los totales abajo y las columnas fijas
// a la izquierda (Gonzalo, 5 dic 2026).
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, } from "react";
import { Desplegable, claseBoton, claseBotonActivo, claseBotonPlano, claseCampo, useDesplegable } from "./desplegable.js";
import { descargarCsv, nombreArchivoCsv } from "./csv.js";
import { descargarXlsx, nombreArchivo } from "./excel.js";
import { hojaDeLaVista } from "./exportar.js";
import { IconoAgrupar, IconoAviso, IconoBuscar, IconoCerrar, IconoChevron, IconoChincheta, IconoColumnas, IconoExportar, IconoFiltro, IconoFlechaAbajo, IconoFlechaArriba, IconoMas, IconoOrdenar, } from "./iconos.js";
import { ANCHO_MAX, ANCHO_MIN, COLUMNAS_VACIAS, MAX_FIJAS, MAX_ORDEN, agruparFilas, alternarFija, aplicarVista, calcularTotales, columnasAPintar, cuantasPegadas, esNegativo, esAgrupable, fijasEnVigor, filtroActivo, filtroVacio, filtrosActivos, hayCambiosColumnas, hayCambiosVista, vistaDeFabrica, idsEnOrden, limitarAncho, llevarColumna, moverColumna, opcionesDeColumna, ordenAlPulsar, textoFiltro, } from "./logica.js";
import { formatoFecha, formatoImporte, formatoNumero } from "../formato.js";
import { usePreferenciaTabla } from "./use-preferencia-tabla.js";
import { PanelHijas } from "./panel-hijas.js";
const ANCHO_TIPO = { texto: 200, numero: 96, importe: 120, fecha: 104, lista: 140 };
const ALTO_FILA = 32;
const PASO_CARGA = 100;
const ANCHO_ESTRECHO = 640;
/** Sangría por nivel de las filas hijas (TA7): 20 px, definida solo aquí. */
export const PASO_NIVEL = 20;
const alineaDerecha = (tipo) => tipo === "numero" || tipo === "importe" || tipo === "fecha";
/** Texto de una celda según su tipo, con números y fechas en español de España. */
export function formatoCelda(tipo, v) {
    if (v === null || v === undefined || v === "")
        return "";
    if (tipo === "numero" && typeof v === "number")
        return formatoNumero(v);
    if (tipo === "importe" && typeof v === "number")
        return formatoImporte(v);
    if (tipo === "fecha" && typeof v === "string")
        return formatoFecha(v) || v;
    if (Array.isArray(v))
        return v.join(", ");
    if (typeof v === "boolean")
        return v ? "Sí" : "No";
    return String(v);
}
/** GRL-1053: un negativo en rojo, con icono de aviso además del «−» (el color nunca es la única señal, CO3). */
function Negativo({ children }) {
    return (_jsxs("span", { "data-negativo": "", className: "inline-flex max-w-full items-center gap-1 text-destructive", children: [_jsx(IconoAviso, { className: "size-3.5 shrink-0" }), _jsx("span", { className: "min-w-0 truncate", children: children })] }));
}
export function Tabla(props) {
    const { id, titulo, columnas, filas, idFila, almacen, acciones, alPulsarFila, seleccionada, cargando, error, alReintentar, vacio, nombrePlural = "filas", hayMas, cargarMas, cargandoMas, alto = "pantalla", alFallarPreferencias, vistaInicial, exportable = true, hijas, textoBusqueda, alCambiarFilasVistas } = props;
    const textoVistaInicial = JSON.stringify(vistaInicial ?? {});
    const fabricaVista = useMemo(() => vistaDeFabrica(JSON.parse(textoVistaInicial)), [textoVistaInicial]);
    const ids = useMemo(() => columnas.map((c) => c.id), [columnas]);
    const ocultasFabrica = useMemo(() => columnas.filter((c) => c.oculta).map((c) => c.id), [columnas]);
    const fijasFabrica = useMemo(() => columnas.filter((c) => c.fija).map((c) => c.id), [columnas]);
    const [pref, cambiarPref] = usePreferenciaTabla({ idTabla: id, ids, ocultasFabrica, fijasFabrica, vistaFabrica: fabricaVista, almacen, alFallar: alFallarPreferencias });
    const { vista, columnas: estadoCol } = pref;
    const cambiarVista = useCallback((f) => cambiarPref((p) => ({ ...p, vista: f(p.vista) })), [cambiarPref]);
    const cambiarColumnas = useCallback((f) => cambiarPref((p) => ({ ...p, columnas: f(p.columnas) })), [cambiarPref]);
    // Ancho del contenedor: en pantallas estrechas salen columnas por prioridad (TA21).
    const caja = useRef(null);
    const [anchoCaja, setAnchoCaja] = useState(0);
    const [altoMax, setAltoMax] = useState(null);
    useLayoutEffect(() => {
        const el = caja.current;
        if (!el)
            return;
        const medir = () => {
            setAnchoCaja(el.clientWidth);
            const arriba = el.getBoundingClientRect().top + window.scrollY;
            const cabecera = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--kit-cabecera-alto")) || 0;
            setAltoMax(alto === "pantalla" ? Math.max(280, window.innerHeight - arriba - 16) : Math.max(280, window.innerHeight - cabecera - 16));
        };
        medir();
        const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir);
        ro?.observe(el);
        window.addEventListener("resize", medir);
        return () => {
            ro?.disconnect();
            window.removeEventListener("resize", medir);
        };
    }, [alto]);
    const anchoDe = useCallback((c) => estadoCol.anchos[c.id] ?? c.ancho ?? ANCHO_TIPO[c.tipo], [estadoCol.anchos]);
    const quitadas = useMemo(() => {
        const res = new Set();
        if (anchoCaja === 0 || anchoCaja >= ANCHO_ESTRECHO)
            return res;
        const pintables = columnasAPintar(columnas, estadoCol);
        let usado = pintables.filter((p) => p.fija).reduce((s, p) => s + anchoDe(p.columna), 0);
        const resto = pintables.filter((p) => !p.fija).sort((a, b) => (a.columna.prioridad ?? 99) - (b.columna.prioridad ?? 99));
        resto.forEach((p, i) => {
            const w = anchoDe(p.columna);
            if (i > 0 && usado + w > anchoCaja)
                res.add(p.columna.id);
            else
                usado += w;
        });
        return res;
    }, [anchoCaja, columnas, estadoCol, anchoDe]);
    // `fija` es aquí la que va pegada a la izquierda: las fijas que no caben pegadas se pintan a continuación (GRL-1000).
    const pintadas = useMemo(() => {
        const todas = columnasAPintar(columnas, estadoCol, quitadas);
        const pegadas = cuantasPegadas(todas.filter((p) => p.fija).map((p) => anchoDe(p.columna)), anchoCaja);
        return todas.map((p, i) => ({ ...p, fija: p.fija && i < pegadas }));
    }, [columnas, estadoCol, quitadas, anchoDe, anchoCaja]);
    const visiblesUsuario = useMemo(() => columnasAPintar(columnas, estadoCol).map((p) => p.columna), [columnas, estadoCol]);
    const izquierdas = useMemo(() => {
        const res = {};
        let x = 0;
        for (const p of pintadas) {
            if (!p.fija)
                break;
            res[p.columna.id] = x;
            x += anchoDe(p.columna);
        }
        return res;
    }, [pintadas, anchoDe]);
    const resultado = useMemo(() => aplicarVista(filas, columnas, vista, visiblesUsuario, textoBusqueda), [filas, columnas, vista, visiblesUsuario, textoBusqueda]);
    // Solo si cambia alguna fila o su orden: las columnas suelen llegar nuevas en cada pintado y, sin comparar, una app que
    // guarde las filas en su estado entraría en un bucle.
    const avisadas = useRef(null);
    useEffect(() => {
        const antes = avisadas.current;
        if (!alCambiarFilasVistas || (antes && antes.length === resultado.length && antes.every((f, i) => f === resultado[i])))
            return;
        avisadas.current = resultado;
        alCambiarFilasVistas(resultado);
    }, [resultado, alCambiarFilasVistas]);
    const columnaGrupo = vista.grupo ? columnas.find((c) => c.id === vista.grupo && esAgrupable(c)) : undefined;
    const grupoOrdenado = columnaGrupo ? vista.orden.some((o) => o.id === columnaGrupo.id) : false;
    const grupos = useMemo(() => (columnaGrupo ? agruparFilas(resultado, columnaGrupo, grupoOrdenado) : null), [resultado, columnaGrupo, grupoOrdenado]);
    const totales = useMemo(() => calcularTotales(resultado, columnas), [resultado, columnas]);
    const hayTotales = columnas.some((c) => c.total);
    const activos = filtrosActivos(vista, columnas);
    const plegados = useMemo(() => new Set(vista.plegados), [vista.plegados]);
    // Filas que se despliegan (GRL-1054). Las abiertas no se guardan: al entrar, todas plegadas. En pantalla estrecha,
    // las hijas se abren en un panel a pantalla completa en vez de debajo de la fila.
    const [desplegadas, setDesplegadas] = useState(() => new Set());
    const [panelDe, setPanelDe] = useState(null);
    const estrecha = anchoCaja > 0 && anchoCaja < ANCHO_ESTRECHO;
    const nombreHijas = hijas?.nombrePlural ?? "líneas";
    const nombreDeFila = (fila) => {
        if (hijas?.nombreFila)
            return hijas.nombreFila(fila);
        const c = columnas[0];
        return c ? formatoCelda(c.tipo, c.texto ? c.texto(fila) : c.valor(fila)) : idFila(fila);
    };
    const tieneHijas = (fila) => (hijas ? hijas.de(fila).length > 0 : false);
    const abrirHijas = (fila, abrir) => {
        const clave = idFila(fila);
        if (estrecha) {
            setPanelDe(abrir ? clave : null);
            return;
        }
        setDesplegadas((d) => {
            if (d.has(clave) === abrir)
                return d;
            const nuevo = new Set(d);
            if (abrir)
                nuevo.add(clave);
            else
                nuevo.delete(clave);
            return nuevo;
        });
    };
    // Carga por partes (TA29): se pintan las primeras filas y se añaden al llegar al final.
    const [limite, setLimite] = useState(PASO_CARGA);
    useEffect(() => setLimite(PASO_CARGA), [vista.orden, vista.filtros, vista.busqueda, vista.grupo]);
    const centinela = useRef(null);
    const totalFilas = resultado.length;
    useEffect(() => {
        const el = centinela.current;
        if (!el || typeof IntersectionObserver === "undefined")
            return;
        const io = new IntersectionObserver((entradas) => {
            if (!entradas.some((e) => e.isIntersecting))
                return;
            if (limite < totalFilas)
                setLimite((l) => l + PASO_CARGA);
            else if (hayMas && !cargandoMas)
                cargarMas?.();
        }, { root: caja.current, rootMargin: "200px" });
        io.observe(el);
        return () => io.disconnect();
    }, [limite, totalFilas, hayMas, cargandoMas, cargarMas]);
    // Menús.
    const menuFiltros = useDesplegable();
    const menuOrden = useDesplegable();
    const menuGrupo = useDesplegable();
    const menuColumnas = useDesplegable();
    const menuExportar = useDesplegable();
    const [filtroAbierto, setFiltroAbierto] = useState(null);
    const anclaFiltro = useRef(null);
    const abrirFiltroDe = (idCol, boton) => {
        anclaFiltro.current = boton;
        setFiltroAbierto(idCol);
        menuFiltros.setAbierto(true);
    };
    const ponerFiltro = (idCol, f) => cambiarVista((v) => {
        const filtros = { ...v.filtros };
        if (filtroActivo(f))
            filtros[idCol] = f;
        else
            delete filtros[idCol];
        return { ...v, filtros };
    });
    const quitarFiltros = () => cambiarVista((v) => ({ ...v, filtros: {}, busqueda: "" }));
    // GRL-988: «Exportar» baja la vista actual, en CSV (para Excel de España) o en Excel; con la agrupación, grupo a grupo.
    const exportar = (formato) => {
        menuExportar.cerrar(false);
        const hoja = hojaDeLaVista(resultado, visiblesUsuario, columnaGrupo && grupos ? { columna: columnaGrupo, grupos } : null);
        if (formato === "csv") {
            descargarCsv({ columnas: hoja.columnas.map(({ titulo, tipo }) => ({ titulo, tipo })), filas: hoja.filas }, nombreArchivoCsv(titulo));
            return;
        }
        descargarXlsx({
            nombre: titulo,
            columnas: hoja.columnas.map(({ columna, titulo: t, tipo }) => ({ titulo: t, tipo, ancho: Math.round(anchoDe(columna) / 7) })),
            filas: hoja.filas,
        }, nombreArchivo(titulo));
    };
    // Arrastrar la cabecera para cambiar el orden (TA26) y su borde para el ancho (TA15).
    const [arrastrando, setArrastrando] = useState(null);
    const [destino, setDestino] = useState(null);
    const empezarAncho = (c, x0) => {
        const w0 = anchoDe(c);
        const mover = (e) => cambiarColumnas((s) => ({ ...s, anchos: { ...s.anchos, [c.id]: limitarAncho(w0 + e.clientX - x0) } }));
        const soltar = () => {
            window.removeEventListener("pointermove", mover);
            window.removeEventListener("pointerup", soltar);
        };
        window.addEventListener("pointermove", mover);
        window.addEventListener("pointerup", soltar);
    };
    const anchoTeclado = (c, e) => {
        const paso = e.shiftKey ? 32 : 8;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            const w = limitarAncho(anchoDe(c) + (e.key === "ArrowRight" ? paso : -paso));
            cambiarColumnas((s) => ({ ...s, anchos: { ...s.anchos, [c.id]: w } }));
        }
        else if (e.key === "Enter") {
            e.preventDefault();
            restablecerAncho(c.id);
        }
    };
    const restablecerAncho = (idCol) => cambiarColumnas((s) => {
        const anchos = { ...s.anchos };
        delete anchos[idCol];
        return { ...s, anchos };
    });
    // Teclado en las filas (TA19): arriba y abajo mueven, Intro abre.
    const teclaFila = (e, fila) => {
        // Solo la fila: las teclas de un campo dentro de una celda (un desplegable, una casilla) son de ese campo.
        if (e.target !== e.currentTarget)
            return;
        if (e.key === "Enter" && alPulsarFila) {
            e.preventDefault();
            alPulsarFila(fila);
            return;
        }
        // Filas que se despliegan (TA19): derecha abre, izquierda cierra; sin detalle, Intro también.
        if (hijas && tieneHijas(fila) && (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Enter")) {
            e.preventDefault();
            const abierta = desplegadas.has(idFila(fila));
            abrirHijas(fila, e.key === "Enter" ? estrecha || !abierta : e.key === "ArrowRight");
            return;
        }
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp")
            return;
        e.preventDefault();
        moverFoco(e.currentTarget, e.key === "ArrowDown" ? 1 : -1);
    };
    const moverFoco = (desde, paso) => {
        // Arriba y abajo pasan también por las hijas que se pueden abrir (TA19).
        const todas = Array.from(caja.current?.querySelectorAll("tbody tr[data-fila], tbody tr[data-hija][tabindex]") ?? []);
        todas[todas.indexOf(desde) + paso]?.focus();
    };
    // Teclado en una hija: Intro abre su detalle; izquierda vuelve a su fila; arriba y abajo mueven.
    const teclaHija = (e, padre, hija) => {
        if (e.target !== e.currentTarget)
            return;
        if (e.key === "Enter" && hijas?.alPulsar) {
            e.preventDefault();
            hijas.alPulsar(hija, padre);
        }
        else if (e.key === "ArrowLeft") {
            e.preventDefault();
            caja.current?.querySelector(`tbody tr[data-fila="${CSS.escape(idFila(padre))}"]`)?.focus();
        }
        else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            moverFoco(e.currentTarget, e.key === "ArrowDown" ? 1 : -1);
        }
    };
    const anchoTotal = pintadas.reduce((s, p) => s + anchoDe(p.columna), 0);
    const numColumnas = pintadas.length + 1;
    const idBuscar = useId();
    const cambiosVista = hayCambiosVista(vista, fabricaVista);
    const cambiosColumnas = hayCambiosColumnas(estadoCol, ids, ocultasFabrica, fijasFabrica);
    const primeraTotal = pintadas.findIndex((p) => p.columna.total);
    // ---- Celdas ----
    const estiloCelda = (c, fija) => (fija ? { left: izquierdas[c.id] } : undefined);
    const cabecera = (c, fija, i) => {
        const regla = vista.orden.findIndex((r) => r.id === c.id);
        const dir = regla === -1 ? null : vista.orden[regla].dir;
        const filtrada = filtroActivo(vista.filtros[c.id]);
        const derecha = alineaDerecha(c.tipo);
        const ultimaFija = fija && pintadas[i + 1] && !pintadas[i + 1].fija;
        return (_jsx("th", { scope: "col", role: "columnheader", "data-columna": c.id, "aria-sort": regla === 0 ? (dir === "asc" ? "ascending" : "descending") : undefined, draggable: !fija || fijasEnVigor(ids, estadoCol.fijas).length > 1, onDragStart: (e) => {
                setArrastrando(c.id);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", c.id);
            }, onDragOver: (e) => {
                if (!arrastrando || arrastrando === c.id)
                    return;
                e.preventDefault();
                const r = e.currentTarget.getBoundingClientRect();
                setDestino({ id: c.id, lado: e.clientX < r.left + r.width / 2 ? "antes" : "despues" });
            }, onDrop: (e) => {
                e.preventDefault();
                if (arrastrando && destino)
                    cambiarColumnas((s) => ({ ...s, orden: llevarColumna(ids, s, arrastrando, destino.id, destino.lado) }));
                setArrastrando(null);
                setDestino(null);
            }, onDragEnd: () => {
                setArrastrando(null);
                setDestino(null);
            }, className: `group/cab top-0 h-8 bg-muted p-0 text-left align-middle text-xs font-medium text-muted-foreground ${fija ? "sticky z-30" : "sticky z-20"} ${ultimaFija ? "border-r border-border" : ""} ${arrastrando === c.id ? "opacity-50" : ""} ${destino?.id === c.id ? (destino.lado === "antes" ? "border-l-2 border-l-ring" : "border-r-2 border-r-ring") : ""}`, style: estiloCelda(c, fija), children: _jsxs("div", { className: `relative flex h-8 items-center gap-0.5 pr-3 pl-2 ${derecha ? "flex-row-reverse pl-1" : ""}`, children: [c.sinOrden ? (_jsx("span", { className: "min-w-0 truncate", children: c.titulo })) : (_jsxs("button", { type: "button", className: `flex h-8 min-w-0 items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring ${derecha ? "flex-row-reverse" : ""} ${dir ? "text-foreground" : ""}`, title: `Ordenar por ${c.titulo}. Con Mayús, se añade al orden.`, "aria-label": `Ordenar por ${c.titulo}${dir ? (dir === "asc" ? ", ahora de menor a mayor" : ", ahora de mayor a menor") : ""}`, onClick: (e) => cambiarVista((v) => ({ ...v, orden: ordenAlPulsar(v.orden, c.id, e.shiftKey) })), children: [_jsx("span", { className: "min-w-0 truncate", children: c.titulo }), dir ? (_jsxs("span", { className: "flex shrink-0 items-center", children: [dir === "asc" ? _jsx(IconoFlechaArriba, {}) : _jsx(IconoFlechaAbajo, {}), vista.orden.length > 1 ? _jsx("span", { className: "text-xs tabular-nums", children: regla + 1 }) : null] })) : null] })), c.sinFiltro ? null : (_jsx("button", { type: "button", className: `flex size-6 shrink-0 items-center justify-center rounded-sm hover:bg-background hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring ${filtrada ? "text-foreground opacity-100" : "opacity-0 group-hover/cab:opacity-100 max-sm:hidden"}`, "aria-label": `Filtrar ${c.titulo}${filtrada ? " (con filtro)" : ""}`, onClick: (e) => abrirFiltroDe(c.id, e.currentTarget), children: _jsx(IconoFiltro, {}) })), _jsx("span", { role: "separator", "aria-orientation": "vertical", "aria-label": `Ancho de ${c.titulo}`, "aria-valuemin": ANCHO_MIN, "aria-valuemax": ANCHO_MAX, "aria-valuenow": anchoDe(c), tabIndex: 0, className: "absolute top-0 right-0 h-8 w-3 cursor-col-resize touch-none focus-visible:outline-2 focus-visible:outline-ring", onPointerDown: (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            empezarAncho(c, e.clientX);
                        }, onDoubleClick: () => restablecerAncho(c.id), onKeyDown: (e) => anchoTeclado(c, e), onDragStart: (e) => e.preventDefault() })] }) }, c.id));
    };
    const celdaDato = (c, fija, fila, i, marcada) => {
        const valor = c.valor(fila);
        const texto = formatoCelda(c.tipo, c.texto ? c.texto(fila) : valor);
        const contenido = c.celda ? c.celda(fila) : c.negativoEnRojo && esNegativo(c.tipo, valor) ? _jsx(Negativo, { children: texto }) : texto;
        const ultimaFija = fija && pintadas[i + 1] && !pintadas[i + 1].fija;
        return (_jsxs("td", { className: `h-8 truncate px-2 align-middle whitespace-nowrap ${alineaDerecha(c.tipo) ? "text-right tabular-nums" : ""} ${fija ? "sticky z-10 bg-background group-hover/fila:bg-muted group-aria-selected/fila:bg-accent" : "relative"} ${ultimaFija ? "border-r border-border" : ""}`, style: estiloCelda(c, fija), children: [i === 0 && marcada ? _jsx("span", { "aria-hidden": "true", className: "absolute inset-y-0 left-0 w-0.5 bg-ring" }) : null, i === 0 && hijas ? conExpansor(fila, contenido) : contenido] }, c.id));
    };
    // Chevron de 16 px con zona de 32 x 32 (TA8, TA9); las filas sin hijas llevan su hueco. No propaga el clic (TA18).
    const conExpansor = (fila, contenido) => {
        const clave = idFila(fila);
        const abierta = !estrecha && desplegadas.has(clave);
        const nombre = nombreDeFila(fila);
        return (_jsxs("span", { className: "-ml-2 flex min-w-0 items-center", children: [tieneHijas(fila) ? (_jsx("button", { type: "button", tabIndex: -1, "aria-expanded": estrecha ? undefined : abierta, "aria-haspopup": estrecha ? "dialog" : undefined, "aria-label": `${abierta ? "Ocultar" : "Ver"} ${nombreHijas} de ${nombre}`, "data-kit": "expansor", className: "flex size-8 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring", onClick: (e) => {
                        e.stopPropagation();
                        abrirHijas(fila, estrecha || !abierta);
                    }, children: _jsx(IconoChevron, { abierto: abierta }) })) : (_jsx("span", { "aria-hidden": "true", className: "size-8 shrink-0" })), _jsx("span", { className: "min-w-0 truncate", children: contenido })] }));
    };
    // Fila hija (TA6, TA7, TA11): mismas columnas que el padre, sangrada un nivel, y vacía donde la columna no la pinta.
    const filaHija = (padre, hija, clavePadre) => {
        const idH = hijas.idHija(hija);
        const marcada = hijas.seleccionada === idH;
        return (_jsxs("tr", { "data-hija": idH, "data-de": clavePadre, "aria-level": 2, "aria-selected": hijas.seleccionada === undefined ? undefined : marcada, tabIndex: hijas.alPulsar ? -1 : undefined, onClick: hijas.alPulsar ? () => hijas.alPulsar(hija, padre) : undefined, onKeyDown: (e) => teclaHija(e, padre, hija), className: `group/fila text-sm hover:bg-muted aria-selected:bg-accent aria-selected:text-accent-foreground ${hijas.alPulsar ? "cursor-pointer" : ""} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`, children: [pintadas.map((p, i) => {
                    const c = p.columna;
                    const ultimaFija = p.fija && pintadas[i + 1] && !pintadas[i + 1].fija;
                    const contenido = c.celdaHija ? c.celdaHija(hija, padre) : null;
                    return (_jsxs("td", { className: `h-8 truncate px-2 align-middle whitespace-nowrap ${alineaDerecha(c.tipo) ? "text-right tabular-nums" : ""} ${p.fija ? "sticky z-10 bg-background group-hover/fila:bg-muted group-aria-selected/fila:bg-accent" : "relative"} ${ultimaFija ? "border-r border-border" : ""}`, style: estiloCelda(c, p.fija), children: [i === 0 && marcada ? _jsx("span", { "aria-hidden": "true", className: "absolute inset-y-0 left-0 w-0.5 bg-ring" }) : null, i === 0 ? _jsx("span", { className: "block min-w-0 truncate", style: { paddingLeft: PASO_NIVEL }, children: contenido }) : contenido] }, c.id));
                }), _jsx("td", { "aria-hidden": "true" })] }, `h:${clavePadre}:${idH}`));
    };
    const filaDatos = (fila, indice) => {
        const clave = idFila(fila);
        const elegida = seleccionada === clave;
        // Sin detalle propio, pulsar una fila que se despliega la abre o la cierra.
        const conHijas = tieneHijas(fila);
        const alPulsar = alPulsarFila ? () => alPulsarFila(fila) : conHijas ? () => abrirHijas(fila, estrecha || !desplegadas.has(clave)) : undefined;
        const enfocable = Boolean(alPulsarFila || hijas);
        const abierta = conHijas && !estrecha && desplegadas.has(clave);
        const hijaAbierta = hijas?.seleccionada;
        const marcada = elegida || (hijas !== undefined && hijaAbierta != null && !abierta && hijas.de(fila).some((h) => hijas.idHija(h) === hijaAbierta));
        // Siempre dentro del mismo Fragment: así la fila no se monta de nuevo al desplegarse y no pierde el foco.
        const filaPadre = (_jsxs("tr", { "data-fila": clave, "aria-selected": alPulsarFila || hijaAbierta !== undefined ? marcada : undefined, "aria-level": hijas ? 1 : undefined, "aria-expanded": conHijas && !estrecha ? abierta : undefined, tabIndex: enfocable ? (elegida || (!seleccionada && indice === 0) ? 0 : -1) : undefined, onClick: alPulsar, onKeyDown: (e) => teclaFila(e, fila), className: `group/fila text-sm ${alPulsar ? "cursor-pointer" : ""} hover:bg-muted aria-selected:bg-accent aria-selected:text-accent-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`, children: [pintadas.map((p, i) => celdaDato(p.columna, p.fija, fila, i, marcada)), _jsx("td", { "aria-hidden": "true" })] }));
        return (_jsxs(Fragment, { children: [filaPadre, abierta && hijas ? hijas.de(fila).map((h) => filaHija(fila, h, clave)) : null] }, clave));
    };
    const textoTotal = (c, v) => (v === null ? "" : c.formatoTotal ? c.formatoTotal(v) : formatoCelda(c.tipo, v));
    const celdaDeTotal = (c, v, filasTotal) => {
        if (c.celdaTotal)
            return c.celdaTotal(v, filasTotal);
        const texto = textoTotal(c, v);
        return c.negativoEnRojo && esNegativo(c.tipo, v) ? _jsx(Negativo, { children: texto }) : texto;
    };
    const filaGrupo = (clave, filasGrupo) => {
        const abierto = !plegados.has(clave);
        const sub = calcularTotales(filasGrupo, columnas);
        const tramo = primeraTotal === -1 ? pintadas.length : Math.max(1, primeraTotal);
        const alternar = () => cambiarVista((v) => ({ ...v, plegados: abierto ? [...v.plegados, clave] : v.plegados.filter((x) => x !== clave) }));
        return (_jsxs("tr", { "data-grupo": clave, className: "text-sm", children: [_jsx("th", { scope: "rowgroup", colSpan: tramo, className: "sticky top-8 left-0 z-20 h-8 bg-muted px-1 text-left font-medium", children: _jsxs("button", { type: "button", "aria-expanded": abierto, "aria-label": `${abierto ? "Ocultar" : "Ver"} ${clave}`, onClick: alternar, className: "flex h-8 max-w-full items-center gap-1 rounded-sm px-1 focus-visible:outline-2 focus-visible:outline-ring", children: [_jsx(IconoChevron, { abierto: abierto }), _jsx("span", { className: "truncate", children: clave }), _jsx("span", { className: "shrink-0 font-normal text-muted-foreground tabular-nums", children: filasGrupo.length })] }) }), pintadas.slice(tramo).map((p) => (_jsx("td", { className: `sticky top-8 z-10 h-8 bg-muted px-2 font-medium whitespace-nowrap ${alineaDerecha(p.columna.tipo) ? "text-right tabular-nums" : ""}`, children: p.columna.total ? celdaDeTotal(p.columna, sub[p.columna.id] ?? null, filasGrupo) : null }, p.columna.id))), _jsx("td", { "aria-hidden": "true", className: "sticky top-8 bg-muted" })] }, `g:${clave}`));
    };
    // ---- Cuerpo ----
    let cuerpo;
    const filaMensaje = (contenido) => (_jsx("tr", { children: _jsx("td", { colSpan: numColumnas, className: "px-3 py-6 align-top", children: _jsx("div", { className: "sticky left-3 max-w-md text-sm", children: contenido }) }) }));
    if (cargando && filas.length === 0) {
        cuerpo = Array.from({ length: 8 }, (_, i) => (_jsxs("tr", { "aria-hidden": "true", children: [pintadas.map((p) => (_jsx("td", { className: "h-8 px-2", children: _jsx("div", { className: "h-3 w-3/4 rounded-sm bg-muted" }) }, p.columna.id))), _jsx("td", {})] }, `e${i}`)));
    }
    else if (error && filas.length === 0) {
        cuerpo = filaMensaje(_jsxs("div", { role: "alert", className: "flex flex-col items-start gap-2", children: [_jsxs("p", { className: "flex items-center gap-1.5 font-medium text-destructive", children: [_jsx(IconoAviso, {}), error] }), _jsx("p", { className: "text-muted-foreground", children: "Comprueba la conexi\u00F3n y vuelve a intentarlo." }), alReintentar ? (_jsx("button", { type: "button", className: claseBoton, onClick: alReintentar, children: "Reintentar" })) : null] }));
    }
    else if (filas.length === 0) {
        cuerpo = filaMensaje(_jsxs("div", { className: "flex flex-col items-start gap-2", children: [_jsx("p", { className: "font-medium", children: vacio?.titulo ?? `Todavía no hay ${nombrePlural}` }), vacio?.texto ? _jsx("p", { className: "text-muted-foreground", children: vacio.texto }) : null, vacio?.accion] }));
    }
    else if (resultado.length === 0) {
        cuerpo = filaMensaje(_jsxs("div", { className: "flex flex-col items-start gap-2", children: [_jsxs("p", { className: "font-medium", children: ["No hay ", nombrePlural, " con esos filtros"] }), _jsx("button", { type: "button", className: claseBoton, onClick: quitarFiltros, children: "Quitar filtros" })] }));
    }
    else if (grupos) {
        let quedan = limite;
        cuerpo = grupos.map((g) => {
            if (quedan <= 0)
                return null;
            const abierto = !plegados.has(g.clave);
            const mostrar = abierto ? g.filas.slice(0, quedan) : [];
            quedan -= Math.max(1, mostrar.length);
            return (_jsxs(Fragment, { children: [filaGrupo(g.clave, g.filas), mostrar.map((f, i) => filaDatos(f, i))] }, g.clave));
        });
    }
    else {
        cuerpo = resultado.slice(0, limite).map((f, i) => filaDatos(f, i));
    }
    const menuEstrecho = anchoCaja > 0 && anchoCaja < ANCHO_ESTRECHO;
    // Panel de las hijas en el móvil: la fila abierta (si sigue en la vista) y las columnas que pintan algo en la hija.
    const panelAbierto = panelDe === null ? undefined : resultado.find((f) => idFila(f) === panelDe);
    const columnasHija = visiblesUsuario.filter((c) => c.celdaHija);
    return (_jsxs("section", { "aria-label": titulo, "data-kit": "tabla", "data-tabla": id, className: "isolate flex min-w-0 flex-col gap-2", children: [_jsxs("div", { className: "flex min-w-0 items-center gap-1.5 max-sm:flex-wrap", children: [_jsxs("label", { htmlFor: idBuscar, className: "sr-only", children: ["Buscar en ", titulo.toLowerCase()] }), _jsxs("div", { className: "relative min-w-24 flex-1 sm:max-w-64", children: [_jsx("span", { className: "pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-muted-foreground", children: _jsx(IconoBuscar, {}) }), _jsx("input", { id: idBuscar, type: "search", placeholder: "Buscar", value: vista.busqueda, onChange: (e) => {
                                    const busqueda = e.target.value;
                                    cambiarVista((v) => ({ ...v, busqueda }));
                                }, className: `${claseCampo} pl-7` })] }), _jsxs("button", { ref: menuFiltros.boton, type: "button", "aria-expanded": menuFiltros.abierto && !anclaFiltroEsCabecera(anclaFiltro.current, menuFiltros.boton.current), "aria-label": `Filtros${activos.length ? ` (${activos.length})` : ""}`, className: `${claseBoton} ${activos.length ? claseBotonActivo : ""}`, onClick: () => {
                            anclaFiltro.current = menuFiltros.boton.current;
                            setFiltroAbierto(null);
                            menuFiltros.setAbierto((a) => !a);
                        }, children: [_jsx(IconoFiltro, {}), _jsx("span", { className: menuEstrecho ? "sr-only" : "", children: "Filtros" }), activos.length ? _jsx("span", { className: "tabular-nums", children: activos.length }) : null] }), _jsxs("button", { ref: menuOrden.boton, type: "button", "aria-expanded": menuOrden.abierto, "aria-label": `Ordenar${vista.orden.length ? ` (${vista.orden.length})` : ""}`, className: `${claseBoton} ${vista.orden.length ? claseBotonActivo : ""}`, onClick: () => menuOrden.setAbierto((a) => !a), children: [_jsx(IconoOrdenar, {}), _jsx("span", { className: menuEstrecho ? "sr-only" : "", children: "Ordenar" }), vista.orden.length ? _jsx("span", { className: "tabular-nums", children: vista.orden.length }) : null] }), _jsxs("button", { ref: menuGrupo.boton, type: "button", "aria-expanded": menuGrupo.abierto, "aria-label": `Agrupar${columnaGrupo ? ` por ${columnaGrupo.titulo}` : ""}`, className: `${claseBoton} ${columnaGrupo ? claseBotonActivo : ""}`, onClick: () => menuGrupo.setAbierto((a) => !a), children: [_jsx(IconoAgrupar, {}), _jsx("span", { className: menuEstrecho ? "sr-only" : "", children: "Agrupar" })] }), _jsxs("button", { ref: menuColumnas.boton, type: "button", "aria-expanded": menuColumnas.abierto, "aria-label": `Columnas, ${visiblesUsuario.length} de ${columnas.length} visibles`, className: `${claseBoton} ${cambiosColumnas ? claseBotonActivo : ""}`, onClick: () => menuColumnas.setAbierto((a) => !a), children: [_jsx(IconoColumnas, {}), _jsx("span", { className: menuEstrecho ? "sr-only" : "", children: "Columnas" }), _jsxs("span", { className: menuEstrecho ? "sr-only" : "text-muted-foreground tabular-nums", children: [visiblesUsuario.length, "/", columnas.length] })] }), exportable ? (_jsxs("button", { ref: menuExportar.boton, type: "button", "aria-expanded": menuExportar.abierto, "aria-label": "Exportar", title: "Exportar lo que se ve", className: claseBoton, disabled: resultado.length === 0, onClick: () => menuExportar.setAbierto((a) => !a), children: [_jsx(IconoExportar, {}), _jsx("span", { className: menuEstrecho ? "sr-only" : "", children: "Exportar" })] })) : null, acciones ? _jsx("div", { "data-kit": "tabla-acciones", className: "ml-auto flex shrink-0 items-center gap-1.5 max-sm:ml-0 max-sm:w-full", children: acciones }) : null] }), activos.length > 0 || cambiosVista ? (_jsxs("div", { className: "flex min-w-0 flex-wrap items-center gap-1.5 text-sm", children: [activos.map(({ columna, filtro }) => (_jsxs("span", { "data-chip": columna.id, className: "inline-flex h-7 max-w-full items-center gap-1 rounded-md border border-border bg-muted pr-0.5 pl-2 max-sm:h-8", children: [_jsxs("button", { type: "button", className: "min-w-0 truncate hover:underline", onClick: (e) => abrirFiltroDe(columna.id, e.currentTarget), children: [_jsxs("span", { className: "font-medium", children: [columna.titulo, ":"] }), " ", textoFiltro(filtro)] }), _jsx("button", { type: "button", "aria-label": `Quitar el filtro de ${columna.titulo}`, className: "flex size-6 shrink-0 items-center justify-center rounded-sm hover:bg-background", onClick: () => ponerFiltro(columna.id, filtroVacio(columna.tipo)), children: _jsx(IconoCerrar, {}) })] }, columna.id))), activos.length > 0 ? (_jsx("button", { type: "button", className: "h-7 rounded-md px-1.5 text-muted-foreground hover:text-foreground hover:underline", onClick: quitarFiltros, children: "Quitar filtros" })) : null, cambiosVista ? (_jsx("button", { type: "button", className: "ml-auto h-7 rounded-md px-1.5 text-muted-foreground hover:text-foreground hover:underline", onClick: () => cambiarVista(() => fabricaVista), children: "Restablecer vista" })) : null] })) : null, _jsx("div", { ref: caja, "data-kit": "tabla-scroll", className: "relative min-h-0 overflow-auto rounded-md border border-border bg-background", style: { maxHeight: altoMax ?? undefined, scrollPaddingTop: ALTO_FILA * (grupos ? 2 : 1), scrollPaddingLeft: Object.values(izquierdas).length ? anchoTotalFijas(pintadas, anchoDe) : undefined }, "aria-busy": cargando || undefined, children: _jsxs("table", { className: "w-full table-fixed border-separate border-spacing-0", style: { minWidth: anchoTotal }, "aria-label": titulo, "aria-rowcount": hijas ? undefined : resultado.length + 1, role: hijas ? "treegrid" : undefined, children: [_jsxs("colgroup", { children: [pintadas.map((p) => (_jsx("col", { style: { width: anchoDe(p.columna) } }, p.columna.id))), _jsx("col", {})] }), _jsx("thead", { children: _jsxs("tr", { children: [pintadas.map((p, i) => cabecera(p.columna, p.fija, i)), _jsx("th", { "aria-hidden": "true", className: "sticky top-0 z-20 bg-muted" })] }) }), _jsxs("tbody", { children: [cuerpo, resultado.length > 0 && (limite < resultado.length || hayMas) ? (_jsx("tr", { ref: centinela, "aria-hidden": "true", children: _jsx("td", { colSpan: numColumnas, className: "h-8 px-2 text-sm text-muted-foreground", children: _jsx("span", { className: "sticky left-2", children: cargandoMas ? "Cargando más…" : "" }) }) })) : null] }), hayTotales && resultado.length > 0 ? (_jsx("tfoot", { children: _jsxs("tr", { className: "text-sm font-medium", children: [pintadas.map((p, i) => (_jsx("td", { className: `sticky bottom-0 h-8 truncate border-t border-border bg-muted px-2 whitespace-nowrap ${alineaDerecha(p.columna.tipo) ? "text-right tabular-nums" : ""} ${p.fija ? "z-30" : "z-20"}`, style: estiloCelda(p.columna, p.fija), children: i === 0 ? `Total (${resultado.length})` : p.columna.total ? (_jsxs(_Fragment, { children: [p.columna.total === "media" ? _jsx("span", { className: "mr-1 font-normal text-muted-foreground", children: "media" }) : null, celdaDeTotal(p.columna, totales[p.columna.id] ?? null, resultado)] })) : null }, p.columna.id))), _jsx("td", { "aria-hidden": "true", className: "sticky bottom-0 border-t border-border bg-muted" })] }) })) : null] }) }), panelAbierto && hijas ? (_jsx(PanelHijas, { titulo: `${nombreHijas.charAt(0).toUpperCase()}${nombreHijas.slice(1)} de ${nombreDeFila(panelAbierto)}`, alCerrar: () => setPanelDe(null), hijas: hijas.de(panelAbierto).map((h) => {
                    const [primera, ...resto] = columnasHija;
                    const alPulsar = hijas.alPulsar;
                    return {
                        id: hijas.idHija(h),
                        nombre: primera?.celdaHija ? primera.celdaHija(h, panelAbierto) : hijas.idHija(h),
                        alAbrir: alPulsar ? () => alPulsar(h, panelAbierto) : undefined,
                        campos: resto.map((c) => ({ id: c.id, titulo: c.titulo, derecha: alineaDerecha(c.tipo), contenido: c.celdaHija(h, panelAbierto) })),
                    };
                }) })) : null, _jsx(Desplegable, { abierto: menuFiltros.abierto, ancla: anclaFiltro, alCerrar: (foco) => {
                    menuFiltros.setAbierto(false);
                    if (foco)
                        requestAnimationFrame(() => anclaFiltro.current?.focus());
                }, titulo: filtroAbierto ? `Filtrar ${columnas.find((c) => c.id === filtroAbierto)?.titulo ?? ""}` : "Filtros", children: filtroAbierto ? (_jsx(EditorFiltro, { columna: columnas.find((c) => c.id === filtroAbierto), filas: filas, filtro: vista.filtros[filtroAbierto], alCambiar: (f) => ponerFiltro(filtroAbierto, f), alVolver: anclaFiltroEsCabecera(anclaFiltro.current, menuFiltros.boton.current) ? undefined : () => setFiltroAbierto(null) })) : (_jsx("ul", { className: "flex flex-col", children: columnas
                        .filter((c) => !c.sinFiltro)
                        .map((c) => {
                        const f = vista.filtros[c.id];
                        return (_jsx("li", { children: _jsxs("button", { type: "button", className: "flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring max-sm:h-11", onClick: () => setFiltroAbierto(c.id), children: [_jsx("span", { className: "min-w-0 flex-1 truncate", children: c.titulo }), filtroActivo(f) ? _jsx("span", { className: "max-w-40 truncate text-xs text-muted-foreground", children: textoFiltro(f) }) : null] }) }, c.id));
                    }) })) }), _jsx(Desplegable, { abierto: menuOrden.abierto, ancla: menuOrden.boton, alCerrar: menuOrden.cerrar, titulo: "Ordenar", children: _jsx(MenuOrden, { columnas: columnas.filter((c) => !c.sinOrden), orden: vista.orden, alCambiar: (orden) => cambiarVista((v) => ({ ...v, orden })) }) }), _jsx(Desplegable, { abierto: menuGrupo.abierto, ancla: menuGrupo.boton, alCerrar: menuGrupo.cerrar, titulo: "Agrupar por", ancho: 260, children: _jsx("div", { role: "radiogroup", "aria-label": "Agrupar por", className: "flex flex-col", children: [{ id: null, titulo: "Sin agrupar" }, ...columnas.filter(esAgrupable).map((c) => ({ id: c.id, titulo: c.titulo }))].map((op) => (_jsxs("label", { className: "flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm hover:bg-muted max-sm:h-11", children: [_jsx("input", { type: "radio", name: `${id}-grupo`, checked: vista.grupo === op.id, onChange: () => cambiarVista((v) => ({ ...v, grupo: op.id, plegados: [] })), className: "accent-primary" }), op.titulo] }, op.id ?? "-"))) }) }), _jsx(Desplegable, { abierto: menuExportar.abierto, ancla: menuExportar.boton, alCerrar: menuExportar.cerrar, titulo: "Exportar lo que se ve", ancho: 280, children: _jsxs("div", { className: "flex flex-col pb-1", "data-menu-exportar": true, children: [_jsx("p", { className: "px-2 pb-1 text-xs text-muted-foreground", children: "Las columnas que se ven, en su orden, con los filtros, la b\u00FAsqueda, el orden y los grupos." }), _jsx("button", { type: "button", className: `${claseBotonPlano} h-8 justify-start px-2 text-sm max-sm:h-11`, onClick: () => exportar("csv"), children: "Exportar CSV" }), _jsx("button", { type: "button", className: `${claseBotonPlano} h-8 justify-start px-2 text-sm max-sm:h-11`, onClick: () => exportar("excel"), children: "Exportar a Excel" })] }) }), _jsx(Desplegable, { abierto: menuColumnas.abierto, ancla: menuColumnas.boton, alCerrar: menuColumnas.cerrar, titulo: "Columnas", children: _jsx(MenuColumnas, { columnas: columnas, estado: estadoCol, quitadas: quitadas, alCambiar: cambiarColumnas, cambios: cambiosColumnas, alRestablecer: () => cambiarColumnas(() => ({ ...COLUMNAS_VACIAS, ocultas: [...ocultasFabrica], fijas: [...fijasFabrica] })) }) })] }));
}
const anclaFiltroEsCabecera = (ancla, botonBarra) => !!ancla && ancla !== botonBarra;
function anchoTotalFijas(pintadas, anchoDe) {
    return pintadas.filter((p) => p.fija).reduce((s, p) => s + anchoDe(p.columna), 0);
}
// ---- Editor de un filtro (TA23) ----
function EditorFiltro({ columna, filas, filtro, alCambiar, alVolver }) {
    const f = filtro ?? filtroVacio(columna.tipo);
    const idA = useId();
    const idB = useId();
    const numero = (t) => {
        const n = Number(t.replace(/\./g, "").replace(",", "."));
        return t.trim() === "" || Number.isNaN(n) ? null : n;
    };
    return (_jsxs("div", { className: "flex flex-col gap-2 px-2 pb-2", children: [f.tipo === "texto" ? (_jsxs("div", { className: "flex flex-col gap-1", children: [_jsx("label", { htmlFor: idA, className: "text-sm", children: "Contiene" }), _jsx("input", { id: idA, "data-autofoco": true, type: "text", className: claseCampo, value: f.texto, onChange: (e) => alCambiar({ tipo: "texto", texto: e.target.value }) })] })) : null, f.tipo === "numero" ? (_jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsxs("div", { className: "flex min-w-0 flex-col gap-1", children: [_jsx("label", { htmlFor: idA, className: "text-sm", children: "Desde" }), _jsx("input", { id: idA, "data-autofoco": true, type: "text", inputMode: "decimal", className: claseCampo, defaultValue: f.min ?? "", onChange: (e) => alCambiar({ ...f, min: numero(e.target.value) }) })] }), _jsxs("div", { className: "flex min-w-0 flex-col gap-1", children: [_jsx("label", { htmlFor: idB, className: "text-sm", children: "Hasta" }), _jsx("input", { id: idB, type: "text", inputMode: "decimal", className: claseCampo, defaultValue: f.max ?? "", onChange: (e) => alCambiar({ ...f, max: numero(e.target.value) }) })] })] })) : null, f.tipo === "fecha" ? (_jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsxs("div", { className: "flex min-w-0 flex-col gap-1", children: [_jsx("label", { htmlFor: idA, className: "text-sm", children: "Desde" }), _jsx("input", { id: idA, "data-autofoco": true, type: "date", className: claseCampo, value: f.desde ?? "", onChange: (e) => alCambiar({ ...f, desde: e.target.value || null }) })] }), _jsxs("div", { className: "flex min-w-0 flex-col gap-1", children: [_jsx("label", { htmlFor: idB, className: "text-sm", children: "Hasta" }), _jsx("input", { id: idB, type: "date", className: claseCampo, value: f.hasta ?? "", onChange: (e) => alCambiar({ ...f, hasta: e.target.value || null }) })] })] })) : null, f.tipo === "lista" ? (_jsxs("fieldset", { className: "flex flex-col", children: [_jsxs("legend", { className: "sr-only", children: ["Opciones de ", columna.titulo] }), opcionesDeColumna(columna, filas).map((op, i) => (_jsxs("label", { className: "flex h-8 cursor-pointer items-center gap-2 rounded-sm px-1 text-sm hover:bg-muted max-sm:h-11", children: [_jsx("input", { type: "checkbox", "data-autofoco": i === 0 ? true : undefined, className: "accent-primary", checked: f.valores.includes(op), onChange: (e) => alCambiar({ tipo: "lista", valores: e.target.checked ? [...f.valores, op] : f.valores.filter((v) => v !== op) }) }), _jsx("span", { className: "truncate", children: op })] }, op)))] })) : null, _jsxs("div", { className: "flex items-center justify-between gap-2", children: [alVolver ? (_jsx("button", { type: "button", className: claseBotonPlano, onClick: alVolver, children: "Todos los filtros" })) : (_jsx("span", {})), filtroActivo(f) ? (_jsx("button", { type: "button", className: claseBotonPlano, onClick: () => alCambiar(filtroVacio(columna.tipo)), children: "Quitar filtro" })) : null] })] }));
}
// ---- Menú «Ordenar» (TA22) ----
function MenuOrden({ columnas, orden, alCambiar }) {
    const libres = columnas.filter((c) => !orden.some((r) => r.id === c.id));
    return (_jsxs("div", { className: "flex flex-col gap-1 px-2 pb-2", children: [orden.length === 0 ? _jsx("p", { className: "py-1 text-sm text-muted-foreground", children: "Sin orden. Pulsa una cabecera o a\u00F1ade una columna." }) : null, orden.map((r, i) => (_jsxs("div", { className: "flex items-center gap-1", children: [_jsx("span", { className: "w-12 shrink-0 text-xs text-muted-foreground", children: i === 0 ? "Por" : "Después" }), _jsx("select", { "aria-label": `Columna ${i + 1} del orden`, className: `${claseCampo} flex-1`, value: r.id, onChange: (e) => alCambiar(orden.map((x, k) => (k === i ? { ...x, id: e.target.value } : x))), children: columnas
                            .filter((c) => c.id === r.id || !orden.some((x) => x.id === c.id))
                            .map((c) => (_jsx("option", { value: c.id, children: c.titulo }, c.id))) }), _jsxs("select", { "aria-label": `Sentido de la columna ${i + 1}`, className: `${claseCampo} w-28 shrink-0`, value: r.dir, onChange: (e) => alCambiar(orden.map((x, k) => (k === i ? { ...x, dir: e.target.value } : x))), children: [_jsx("option", { value: "asc", children: "A a Z, 1 a 9" }), _jsx("option", { value: "desc", children: "Z a A, 9 a 1" })] }), _jsx("button", { type: "button", "aria-label": `Quitar ${columnas.find((c) => c.id === r.id)?.titulo ?? ""} del orden`, className: claseBotonPlano, onClick: () => alCambiar(orden.filter((_, k) => k !== i)), children: _jsx(IconoCerrar, {}) })] }, r.id))), _jsxs("div", { className: "flex items-center justify-between gap-2 pt-1", children: [orden.length < MAX_ORDEN && libres.length > 0 ? (_jsxs("button", { type: "button", className: claseBotonPlano, onClick: () => alCambiar([...orden, { id: libres[0].id, dir: "asc" }]), children: [_jsx(IconoMas, {}), "A\u00F1adir columna al orden"] })) : (_jsx("span", {})), orden.length > 0 ? (_jsx("button", { type: "button", className: claseBotonPlano, onClick: () => alCambiar([]), children: "Quitar orden" })) : null] })] }));
}
// ---- Menú «Columnas» (TA13, TA25, TA26, TA30) ----
function MenuColumnas({ columnas, estado, quitadas, alCambiar, cambios, alRestablecer, }) {
    const ids = columnas.map((c) => c.id);
    const enOrden = columnasAPintar(columnas, { ...estado, ocultas: [] });
    const porId = new Map(columnas.map((c) => [c.id, c]));
    const fijas = new Set(fijasEnVigor(ids, estado.fijas));
    const ocultas = new Set(estado.ocultas);
    const orden = idsEnOrden(ids, estado.orden);
    return (_jsxs("div", { className: "flex flex-col pb-1", children: [_jsx("ul", { className: "flex flex-col", children: enOrden.map(({ columna: { id } }) => {
                    const c = porId.get(id);
                    const fija = fijas.has(id);
                    const primera = id === ids[0];
                    const mismos = orden.filter((x) => fijas.has(x) === fija);
                    const pos = mismos.indexOf(id);
                    return (_jsxs("li", { "data-menu-columna": id, className: "flex h-8 items-center gap-1 rounded-sm px-1 hover:bg-muted max-sm:h-11", children: [_jsxs("label", { className: "flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm", children: [_jsx("input", { type: "checkbox", className: "accent-primary", checked: fija || !ocultas.has(id), disabled: fija, title: fija ? "Una columna fija no se oculta" : undefined, onChange: (e) => alCambiar((s) => ({ ...s, ocultas: e.target.checked ? s.ocultas.filter((x) => x !== id) : [...s.ocultas, id] })) }), _jsx("span", { className: "truncate", children: c.titulo }), quitadas.has(id) ? _jsx("span", { className: "shrink-0 text-xs text-muted-foreground", children: "(no cabe)" }) : null] }), _jsx("button", { type: "button", className: claseBotonPlano, disabled: primera || (!fija && fijas.size >= MAX_FIJAS), "aria-pressed": fija, "aria-label": primera ? `${c.titulo} va siempre fija` : fija ? `Soltar ${c.titulo}` : `Fijar ${c.titulo} a la izquierda`, title: primera ? "La primera columna va siempre fija" : !fija && fijas.size >= MAX_FIJAS ? "Como mucho, tres columnas fijas" : undefined, onClick: () => alCambiar((s) => ({ ...s, fijas: alternarFija(ids, s, id), ocultas: s.ocultas.filter((x) => x !== id) })), children: _jsx(IconoChincheta, { suelta: !fija }) }), _jsx("button", { type: "button", className: claseBotonPlano, disabled: pos <= 0, "aria-label": `Subir ${c.titulo}`, onClick: () => alCambiar((s) => ({ ...s, orden: moverColumna(ids, s, id, -1) })), children: _jsx(IconoFlechaArriba, {}) }), _jsx("button", { type: "button", className: claseBotonPlano, disabled: pos === -1 || pos >= mismos.length - 1, "aria-label": `Bajar ${c.titulo}`, onClick: () => alCambiar((s) => ({ ...s, orden: moverColumna(ids, s, id, 1) })), children: _jsx(IconoFlechaAbajo, {}) })] }, id));
                }) }), cambios ? (_jsx("div", { className: "px-1 pt-1", children: _jsx("button", { type: "button", className: `${claseBoton} w-full justify-center`, onClick: alRestablecer, children: "Restablecer columnas" }) })) : null] }));
}
