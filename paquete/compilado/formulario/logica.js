// Lógica pura del formulario común (GRL-837, ficha «Formulario»): comprobaciones iguales en las cuatro apps.
// Sin dependencias.
import { formatoNumero, leerNumero } from "../formato.js";
/** Errores que se enseñan: solo los de campos que ya se han dejado o, tras enviar, todos (FO5). */
export function erroresVisibles(errores, tocados, enviado) {
    if (enviado)
        return errores;
    const salida = {};
    for (const [campo, texto] of Object.entries(errores))
        if (texto && tocados.has(campo))
            salida[campo] = texto;
    return salida;
}
/** Primer campo con error, en el orden en que salen en pantalla. */
export function primerError(errores, orden) {
    for (const campo of orden)
        if (errores[campo])
            return campo;
    const resto = Object.entries(errores).find(([, t]) => Boolean(t));
    return resto ? resto[0] : null;
}
export const hayErrores = (errores) => Object.values(errores).some(Boolean);
/** Compara valores de formulario sin importar el orden de las claves. */
export function iguales(a, b) {
    if (Object.is(a, b))
        return true;
    if (typeof a !== "object" || typeof b !== "object" || a === null || b === null)
        return false;
    if (Array.isArray(a) !== Array.isArray(b))
        return false;
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length)
        return false;
    return ka.every((k) => iguales(a[k], b[k]));
}
// ---- Reglas habituales. Cada una dice qué pasa y cómo arreglarlo (FO5). ----
export const obligatorio = (valor, que) => valor === null || valor === undefined || (typeof valor === "string" && valor.trim() === "") ? `Escribe ${que}` : undefined;
export function correoValido(valor) {
    if (!valor.trim())
        return undefined;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim()) ? undefined : "Escribe un correo con este formato: nombre@empresa.es";
}
export function numeroEntre(valor, min, max) {
    if (!valor.trim())
        return undefined;
    const n = leerNumero(valor);
    if (n === null)
        return "Escribe un número, por ejemplo 12,5";
    if (min !== null && n < min)
        return min === 0 ? "Escribe un número mayor o igual que 0" : `Escribe un número mayor o igual que ${formatoNumero(min)}`;
    if (max !== null && n > max)
        return `Escribe un número menor o igual que ${formatoNumero(max)}`;
    return undefined;
}
