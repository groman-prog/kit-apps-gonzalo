// Cliente mínimo de Scaleway Object Storage (compatible con S3) para la copia diaria de las apps (GRL-832).
// Solo sube objetos con retención COMPLIANCE. Sin dependencias: Web Crypto y fetch. Nunca devuelve ni escribe claves.
export const REGION = "fr-par";
export const HOST = "s3.fr-par.scw.cloud";
export const CONTENEDOR = "gonzalo-copias-apps-k7m2qx";
export const DIAS_RETENCION = 30;
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
export async function sha256Hex(d) {
    const bytes = typeof d === "string" ? enc.encode(d) : d;
    return hex(await crypto.subtle.digest("SHA-256", bytes));
}
async function hmac(clave, d) {
    const k = await crypto.subtle.importKey("raw", clave, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return crypto.subtle.sign("HMAC", k, enc.encode(d));
}
const codificar = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
/** Firma AWS Signature V4 (servicio s3, región fr-par). Devuelve la URL y las cabeceras que hay que enviar. */
export async function firmar(p, acceso, secreto, ahora) {
    const amz = ahora
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "");
    const dia = amz.slice(0, 8);
    const hashCuerpo = await sha256Hex(p.cuerpo ?? new Uint8Array());
    const cab = {
        ...(p.cabeceras ?? {}),
        host: HOST,
        "x-amz-content-sha256": hashCuerpo,
        "x-amz-date": amz,
    };
    const nombres = Object.keys(cab)
        .map((k) => k.toLowerCase())
        .sort();
    const valores = Object.fromEntries(Object.entries(cab).map(([k, v]) => [k.toLowerCase(), v.trim()]));
    const canonCab = nombres.map((n) => `${n}:${valores[n]}\n`).join("");
    const rutaCodificada = p.ruta.split("/").map(codificar).join("/");
    const firmadas = nombres.join(";");
    const canonica = [p.metodo, rutaCodificada, "", canonCab, firmadas, hashCuerpo].join("\n");
    const alcance = `${dia}/${REGION}/s3/aws4_request`;
    const aFirmar = ["AWS4-HMAC-SHA256", amz, alcance, await sha256Hex(canonica)].join("\n");
    let k = await hmac(enc.encode("AWS4" + secreto), dia);
    k = await hmac(k, REGION);
    k = await hmac(k, "s3");
    k = await hmac(k, "aws4_request");
    const firma = hex(await hmac(k, aFirmar));
    const resto = Object.fromEntries(Object.entries(cab).filter(([k]) => k !== "host"));
    return {
        url: `https://${HOST}${rutaCodificada}`,
        cabeceras: {
            ...resto,
            Authorization: `AWS4-HMAC-SHA256 Credential=${acceso}/${alcance}, SignedHeaders=${firmadas}, Signature=${firma}`,
        },
    };
}
/** Saca `<Code>` de la respuesta XML de error de S3 (nunca devuelve el cuerpo entero). */
export function codigoError(xml) {
    const m = /<Code>([A-Za-z0-9_.-]{1,64})<\/Code>/.exec(xml);
    return m ? (m[1] ?? null) : null;
}
/** Fecha hasta la que el objeto no se puede borrar ni acortar: ahora + 30 días, en ISO sin milisegundos. */
export function fechaRetencion(ahora) {
    return new Date(ahora.getTime() + DIAS_RETENCION * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
}
/** Almacén real: cada subida lleva retención COMPLIANCE de 30 días. */
export function crearAlmacen(o) {
    return {
        async subir(clave, bytes) {
            const ahora = o.ahora();
            const f = await firmar({
                metodo: "PUT",
                ruta: `/${CONTENEDOR}/${clave}`,
                cuerpo: bytes,
                cabeceras: {
                    "content-type": "application/octet-stream",
                    "x-amz-object-lock-mode": "COMPLIANCE",
                    "x-amz-object-lock-retain-until-date": fechaRetencion(ahora),
                },
            }, o.acceso, o.secreto, ahora);
            // fetch se llama suelto, nunca como o.fetch(...): en el servidor de Lovable (Cloudflare) llamarlo
            // colgado de otro objeto da «Illegal invocation» (primera copia del 9 dic 2026).
            const pedir = o.fetch;
            const r = await pedir(f.url, { method: "PUT", headers: f.cabeceras, body: bytes });
            if (r.status !== 200) {
                const codigo = r.status >= 400 ? codigoError(await r.text()) : null;
                throw new Error(`Scaleway rechazó la subida de ${clave}: HTTP ${r.status}${codigo ? ` (${codigo})` : ""}`);
            }
            await r.arrayBuffer();
        },
    };
}
