// Ejecutar un agente de IA y dejar su rastro (GRL-950). Solo en el servidor de la app, con su cliente de servicio: las
// tablas agente_config, agente_ejecucion y agente_decision (SQL del molde, 20261209000106_agentes.sql) solo las
// escribe el servidor. El agente lo define la app (texto base, formato de salida y comprobaciones); Control Center
// manda el interruptor, el modelo, las instrucciones, la autonomía y los topes, que la app guarda en agente_config.
import { ErrorPasarela, llamarPasarela } from "./pasarela.js";
import { columnasDeMedida, componerSistema, configEfectiva, errorDeExito, costeMicros, leerConfig, mensajeDeError, mensajeDeParada, puedeEjecutar, } from "./logica.js";
import { TIPOS } from "./tipos.js";
const CLAVE_VALIDA = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Comprueba la definición al cargar el módulo: un error aquí es un error de programación, no de la IA. */
export function definirAgente(d) {
    if (!CLAVE_VALIDA.test(d.clave) || d.clave.length > 60)
        throw new Error(`Clave de agente no válida: ${d.clave}`);
    if (!(d.tipo in TIPOS))
        throw new Error(`Tipo de agente desconocido: ${String(d.tipo)}`);
    if (d.autonomias.length === 0 || !d.autonomias.includes(d.porDefecto.autonomia))
        throw new Error(`La autonomía por defecto de ${d.clave} no está entre las que soporta.`);
    const exito = errorDeExito(d.exito);
    if (exito)
        throw new Error(`Éxito del agente ${d.clave} no válido: ${exito}.`);
    return d;
}
const COLUMNAS_CONFIG = "clave, activo, modelo, instrucciones, version, autonomia, tope_gasto_dia_micros, tope_tiempo_ms, precio_entrada_micros_millon, precio_salida_micros_millon";
export function crearAgentes(opciones) {
    const { admin } = opciones;
    const ahora = opciones.ahora ?? Date.now;
    async function apuntar(fila) {
        const { data, error } = await admin.from("agente_ejecucion").insert(fila).select("id").single();
        if (error || !data) {
            console.warn(`[agentes] sin rastro de la ejecución de ${String(fila["agente"])}: ${error?.message ?? "sin id"}`);
            return null;
        }
        return data.id;
    }
    async function ejecutar(def, entrada, quien = {}) {
        const leida = await admin.from("agente_config").select(COLUMNAS_CONFIG).eq("clave", def.clave).maybeSingle();
        if (leida.error)
            console.warn(`[agentes] sin configuración de ${def.clave}: ${leida.error.message}`);
        const config = configEfectiva(leerConfig(leida.data), def.porDefecto, def.autonomias);
        let gastoHoy = 0;
        if (config.activo && config.topeGastoDiaMicros !== null) {
            const g = await admin.rpc("agente_gasto_hoy", { _clave: def.clave });
            if (g.error)
                console.warn(`[agentes] sin el gasto de hoy de ${def.clave}: ${g.error.message}`);
            else
                gastoHoy = Number(g.data) || 0;
        }
        const comun = {
            agente: def.clave,
            tipo: def.tipo,
            modelo: config.modelo,
            version: config.version,
            origen: quien.origen ?? (quien.usuarioId ? "persona" : "tarea"),
            entrada: def.rastro?.entrada ? def.rastro.entrada(entrada) : entrada,
            creado_por: quien.usuarioId ?? null,
        };
        const permiso = puedeEjecutar(config, gastoHoy);
        if (!permiso.ok) {
            const mensaje = mensajeDeParada(permiso.motivo, config.modelo);
            const ejecucionId = await apuntar({ ...comun, estado: "parada", salida: null, error: mensaje });
            return { estado: "parada", motivo: permiso.motivo, mensaje, ejecucionId };
        }
        const inicio = ahora();
        const duracion = () => Math.max(0, Math.round(ahora() - inicio));
        let respuesta;
        try {
            respuesta = await llamarPasarela({
                clave: opciones.clavePasarela(),
                modelo: config.modelo,
                sistema: componerSistema({ base: def.base, instrucciones: config.instrucciones }),
                mensaje: def.mensaje(entrada),
                herramienta: def.herramienta,
                tiempoMs: config.tiempoMs,
                buscar: opciones.buscar,
            });
        }
        catch (e) {
            if (!(e instanceof ErrorPasarela))
                console.error(`[agentes] ${def.clave}`, e);
            const mensaje = e instanceof ErrorPasarela ? e.message : "No se ha podido consultar a la IA.";
            const ejecucionId = await apuntar({ ...comun, estado: "fallo", salida: null, error: mensaje, duracion_ms: duracion() });
            return { estado: "fallo", mensaje, ejecucionId };
        }
        const uso = {
            modelo: respuesta.modelo,
            tokens_entrada: respuesta.uso.entrada,
            tokens_salida: respuesta.uso.salida,
            coste_micros: costeMicros(respuesta.uso, config.precio),
            duracion_ms: duracion(),
        };
        let salida;
        try {
            salida = def.validar(respuesta.datos, entrada);
        }
        catch (e) {
            const mensaje = mensajeDeError(e);
            const ejecucionId = await apuntar({ ...comun, ...uso, estado: "no_valida", salida: null, error: mensaje });
            return { estado: "no_valida", mensaje, ejecucionId };
        }
        const ejecucionId = await apuntar({
            ...comun,
            ...uso,
            estado: "ok",
            salida: def.rastro?.salida ? def.rastro.salida(salida, respuesta.datos) : salida,
            error: null,
        });
        return { estado: "ok", salida, autonomia: config.autonomia, modelo: respuesta.modelo, ejecucionId };
    }
    /**
     * Apunta qué se hizo con lo que propuso el agente y, con `medida` (GRL-1012), cómo salió: acierto, corregida o
     * rechazada, los campos corregidos y el comentario de quien lo revisó. Si no queda rastro, lanza: la decisión no se
     * pierde en silencio.
     */
    async function registrarDecision(ejecucionId, decision, quien, medida) {
        const columnas = medida ? columnasDeMedida(medida) : {};
        const { error } = await admin
            .from("agente_decision")
            .insert({
            ejecucion_id: ejecucionId,
            decision,
            quien: quien.tipo,
            creado_por: quien.tipo === "persona" ? quien.usuarioId : null,
            ...columnas,
        })
            .select("id")
            .single();
        if (error)
            throw new Error(`No ha quedado el rastro de lo que se ha hecho con las propuestas de la IA: ${error.message}`);
    }
    return { ejecutar, registrarDecision };
}
