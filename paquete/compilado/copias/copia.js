// Copia diaria de una app en Scaleway (GRL-832; a la caja común el 10 dic 2026). Lógica pura: la base, los
// archivos, el registro, el progreso y el almacén se inyectan; cada app pone su nombre y su conexión.
//
// Una llamada, la copia entera (10 dic 2026): la tarea programada es propia de cada app (plantillas/copias) y
// espera la respuesta hasta `ESPERA_TAREA_MS`, así que cada llamada hace la copia completa. Como red, lo hecho se
// apunta en el progreso del día: si una llamada se corta a mitad, la siguiente sigue donde se quedó en vez de
// empezar de cero. Las tablas ya subidas hoy no se repiten; los archivos ya copiados nunca se repiten. El
// manifiesto y la fila del registro solo se escriben al final.
import { cifrar } from "./cifrado.js";
import { sha256Hex } from "./s3.js";
/** Un archivo mayor que esto no se copia (cabe entero en memoria al cifrarlo) y queda anotado como fallido. */
export const MAX_BYTES_ARCHIVO = 40 * 1024 * 1024;
/** Archivos nuevos por llamada: el resto queda pendiente y entra en la llamada siguiente. */
export const MAX_ARCHIVOS_NUEVOS = 200;
/** Lo que espera la tarea programada propia la respuesta (`timeout_milliseconds` de la plantilla SQL). */
export const ESPERA_TAREA_MS = 4 * 60_000;
/** Tiempo de trabajo de cada llamada: la copia tarda menos de un minuto; deja margen hasta `ESPERA_TAREA_MS`. */
export const PLAZO_TANDA_MS = 3 * 60_000;
/** Tablas que nunca entran: guardan el hash de una clave o son el propio registro de copias. */
export const TABLAS_EXCLUIDAS = new Set([
    "clave_lectura_control_center",
    "copias_archivo",
    "copias_registro",
    "copias_progreso",
]);
/** Columnas con nombre de secreto: se quitan de cualquier tabla y se anota cuáles en el manifiesto. */
export const COLUMNA_SECRETA = /(secret|secreto|token|password|contrasena|api_?key|private)/i;
export function esTablaCopiable(nombre) {
    return !TABLAS_EXCLUIDAS.has(nombre) && !/_vista$/.test(nombre);
}
/** Fecha de hoy en Madrid, AAAA-MM-DD. */
export function fechaMadrid(ahora) {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Madrid",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(ahora);
}
export const rutaDiaria = (app, fecha, nombre) => `diarias/${app}/${fecha}/${nombre}`;
export const rutaMensual = (app, fecha, nombre) => `mensuales/${app}/${fecha.slice(0, 7)}/${nombre}`;
export const claveArchivo = (app, huellaContenido) => `archivos/${app}/${huellaContenido}.enc`;
const enc = new TextEncoder();
function quitarSecretas(fila, omitidas) {
    const r = {};
    for (const [k, v] of Object.entries(fila)) {
        if (COLUMNA_SECRETA.test(k))
            omitidas.add(k);
        else
            r[k] = v;
    }
    return r;
}
function comprobarSinSecretos(texto, secretos, que) {
    for (const s of secretos) {
        if (s.length >= 8 && texto.includes(s))
            throw new Error(`Aborto: ${que} contiene el valor de una clave o secreto`);
    }
}
/** Hace una tanda de la copia de hoy: sigue donde se quedó la anterior y termina si le da tiempo. */
export async function ejecutarTanda(d) {
    const inicio = d.ahora();
    const limite = inicio.getTime() + (d.plazoMs ?? PLAZO_TANDA_MS);
    const sinTiempo = () => d.ahora().getTime() >= limite;
    const fecha = fechaMadrid(inicio);
    const mensual = fecha.endsWith("-01");
    const excluidas = new Set(d.tablasExcluidas ?? []);
    let objetos = 0;
    async function subir(nombre, bytes) {
        await d.almacen.subir(rutaDiaria(d.app, fecha, nombre), bytes);
        objetos++;
        if (mensual) {
            await d.almacen.subir(rutaMensual(d.app, fecha, nombre), bytes);
            objetos++;
        }
    }
    // 1. Datos de la base: un fichero NDJSON cifrado por tabla, subido en cuanto está listo y apuntado en el progreso.
    const todas = (await d.fuente.tablas()).filter((t) => esTablaCopiable(t) && !excluidas.has(t)).sort();
    const hechas = new Map((await d.progreso.tablasHechas(fecha)).map((t) => [t.tabla, t]));
    for (const tabla of todas) {
        if (hechas.has(tabla))
            continue;
        if (sinTiempo())
            return incompleta();
        const omitidas = new Set();
        const lineas = [];
        for await (const pagina of d.fuente.filas(tabla)) {
            for (const f of pagina)
                lineas.push(JSON.stringify(quitarSecretas(f, omitidas)));
        }
        const texto = lineas.join("\n") + (lineas.length ? "\n" : "");
        comprobarSinSecretos(texto, d.valoresSecretos, `la tabla ${tabla}`);
        const plano = enc.encode(texto);
        const objeto = `datos/${tabla}.ndjson.enc`;
        const antes = objetos;
        await subir(objeto, await cifrar(plano, d.llavePublica));
        const t = {
            tabla,
            filas: lineas.length,
            objeto,
            sha256: await sha256Hex(plano),
            omitidas: [...omitidas].sort(),
            objetos: objetos - antes,
        };
        await d.progreso.anotarTabla(fecha, t);
        hechas.set(tabla, t);
    }
    // 2. Archivos: cada uno se copia una sola vez, con nombre basado en la huella de su contenido.
    const copiados = await d.registro.archivosCopiados();
    const porOrigen = new Map(copiados.map((c) => [`${c.bucket}\u0000${c.nombre}\u0000${c.huella}`, c]));
    const clavesExistentes = new Set(copiados.map((c) => c.clave));
    const referencias = [];
    const fallidos = [];
    let nuevos = 0;
    let pendientes = 0;
    let objetosArchivos = 0;
    let cortada = false;
    for (const a of await d.fuente.archivos()) {
        const ya = porOrigen.get(`${a.bucket}\u0000${a.nombre}\u0000${a.huella}`);
        if (ya) {
            referencias.push({ bucket: a.bucket, nombre: a.nombre, huella: a.huella, objeto: ya.clave });
            continue;
        }
        if (a.tamano > MAX_BYTES_ARCHIVO) {
            fallidos.push({ bucket: a.bucket, nombre: a.nombre, motivo: "demasiado grande" });
            continue;
        }
        if (cortada || nuevos >= MAX_ARCHIVOS_NUEVOS || sinTiempo()) {
            cortada = true;
            pendientes++;
            continue;
        }
        try {
            const plano = await d.fuente.descargar(a);
            const clave = claveArchivo(d.app, await sha256Hex(plano));
            if (!clavesExistentes.has(clave)) {
                await d.almacen.subir(clave, await cifrar(plano, d.llavePublica));
                objetosArchivos++;
                clavesExistentes.add(clave);
            }
            const c = { bucket: a.bucket, nombre: a.nombre, huella: a.huella, clave };
            await d.registro.anotarArchivo(c);
            referencias.push({ bucket: a.bucket, nombre: a.nombre, huella: a.huella, objeto: clave });
            nuevos++;
        }
        catch (e) {
            fallidos.push({
                bucket: a.bucket,
                nombre: a.nombre,
                motivo: e instanceof Error ? e.message.slice(0, 200) : "error",
            });
        }
    }
    const delDia = await d.progreso.sumarArchivos(fecha, nuevos, objetosArchivos);
    // Si se acabó el tiempo con archivos por copiar, la tanda siguiente sigue (las tablas ya no se repiten).
    if (pendientes > 0 && sinTiempo())
        return incompleta(delDia.nuevos);
    // 3. Manifiesto: qué hay en esta copia y a qué objetos de archivos/ apunta (también cifrado: lleva nombres de archivo).
    const tablas = todas.map((t) => hechas.get(t)).filter(Boolean);
    const omitidas = [...new Set(tablas.flatMap((t) => t.omitidas))].sort();
    const manifiesto = JSON.stringify({
        version: 1,
        app: d.app,
        fecha,
        creada: d.ahora().toISOString(),
        tablas: tablas.map(({ tabla, filas, objeto, sha256 }) => ({ tabla, filas, objeto, sha256 })),
        columnas_omitidas: omitidas,
        archivos: referencias,
        archivos_pendientes: pendientes,
        archivos_fallidos: fallidos,
    });
    comprobarSinSecretos(manifiesto, d.valoresSecretos, "el manifiesto");
    await subir("manifiesto.json.enc", await cifrar(enc.encode(manifiesto), d.llavePublica));
    const resumen = {
        fecha,
        tablas: tablas.length,
        filas: tablas.reduce((s, t) => s + t.filas, 0),
        archivos_nuevos: delDia.nuevos,
        archivos_pendientes: pendientes,
        archivos_fallidos: fallidos.length,
        mensual,
        objetos_subidos: tablas.reduce((s, t) => s + t.objetos, 0) + delDia.objetos + (mensual ? 2 : 1),
    };
    await d.registro.anotarCopia(resumen);
    return { completa: true, resumen };
    function incompleta(archivosNuevos = 0) {
        const quedan = todas.filter((t) => !hechas.has(t)).length;
        return {
            completa: false,
            fecha,
            tablas_hechas: todas.length - quedan,
            tablas_quedan: quedan,
            archivos_nuevos: archivosNuevos,
        };
    }
}
/** La copia entera de una vez (sin plazo). La usan las pruebas y una copia a mano desde fuera de Lovable. */
export async function ejecutarCopia(d) {
    const r = await ejecutarTanda({ ...d, plazoMs: Number.POSITIVE_INFINITY });
    if (!r.completa)
        throw new Error("La copia no terminó");
    return r.resumen;
}
