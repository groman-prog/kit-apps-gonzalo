export function progresoEnMemoria() {
    const tablas = new Map();
    const archivos = new Map();
    return {
        tablas,
        async tablasHechas(fecha) {
            return tablas.get(fecha) ?? [];
        },
        async anotarTabla(fecha, t) {
            tablas.set(fecha, [...(tablas.get(fecha) ?? []).filter((x) => x.tabla !== t.tabla), t]);
        },
        async sumarArchivos(fecha, nuevos, objetos) {
            const a = archivos.get(fecha) ?? { nuevos: 0, objetos: 0 };
            const s = { nuevos: a.nuevos + nuevos, objetos: a.objetos + objetos };
            archivos.set(fecha, s);
            return s;
        },
    };
}
