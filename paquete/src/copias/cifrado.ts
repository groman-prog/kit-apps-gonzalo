// Cifrado de las copias (GRL-832; a la caja común el 10 dic 2026). Cifrado híbrido: cada objeto lleva sus claves AES y HMAC aleatorias, cerradas con la llave PÚBLICA (RSA-OAEP, SHA-256).
// La app solo tiene la pública: puede cerrar, no abrir. La privada vive solo en el gestor de contraseñas de Gonzalo.
// Formato «TCP1»: "TCP1" | largo de la clave cerrada (2 bytes) | clave cerrada | IV (16) | AES-256-CBC | HMAC-SHA256 de todo lo anterior (32).
// Se eligió CBC + HMAC (y no GCM) para que Windows PowerShell 5.1 pueda abrirlo sin instalar nada (herramientas/copias/ del kit).

export const MAGIA = new TextEncoder().encode("TCP1")

export type JwkRsa = JsonWebKey & { kty: "RSA"; n: string; e: string }

/** Lee la llave pública (JWK en JSON) del secreto. Falla si trae la parte privada: la app nunca debe tenerla. */
export function leerLlavePublica(texto: string): JwkRsa {
  let j: unknown
  try {
    j = JSON.parse(texto)
  } catch {
    throw new Error("La llave pública no es un JSON válido")
  }
  const o = j as Record<string, unknown>
  if (!o || o["kty"] !== "RSA" || typeof o["n"] !== "string" || typeof o["e"] !== "string") {
    throw new Error("La llave pública no tiene el formato esperado")
  }
  if ("d" in o || "p" in o || "q" in o)
    throw new Error("Ese secreto contiene la parte privada: usa solo la llave pública")
  return { kty: "RSA", n: o["n"], e: o["e"] }
}

async function importarPublica(jwk: JwkRsa): Promise<CryptoKey> {
  return crypto.subtle.importKey("jwk", jwk, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"])
}

async function macHmac(clave: Uint8Array, datos: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey(
    "raw",
    clave as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  )
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, datos as BufferSource))
}

function juntar(...partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((n, p) => n + p.length, 0)
  const r = new Uint8Array(total)
  let o = 0
  for (const p of partes) {
    r.set(p, o)
    o += p.length
  }
  return r
}

export async function cifrar(datos: Uint8Array, publica: JwkRsa): Promise<Uint8Array> {
  const claves = crypto.getRandomValues(new Uint8Array(64)) // 32 de AES + 32 de HMAC
  const iv = crypto.getRandomValues(new Uint8Array(16))
  const aes = await crypto.subtle.importKey("raw", claves.slice(0, 32) as BufferSource, "AES-CBC", false, [
    "encrypt",
  ])
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-CBC", iv }, aes, datos as BufferSource))
  const cerrada = new Uint8Array(
    await crypto.subtle.encrypt({ name: "RSA-OAEP" }, await importarPublica(publica), claves as BufferSource),
  )
  const largo = new Uint8Array([cerrada.length >> 8, cerrada.length & 255])
  const cuerpo = juntar(MAGIA, largo, cerrada, iv, ct)
  return juntar(cuerpo, await macHmac(claves.slice(32), cuerpo))
}

/** Abre una copia con la llave privada (JWK). Solo se usa en pruebas y en herramientas de Gonzalo; la app no la tiene. */
export async function descifrar(objeto: Uint8Array, privada: JsonWebKey): Promise<Uint8Array> {
  if (objeto.length < 4 + 2 + 16 + 16 + 32 || MAGIA.some((b, i) => objeto[i] !== b))
    throw new Error("No es una copia de Terrats")
  const largo = ((objeto[4] ?? 0) << 8) | (objeto[5] ?? 0)
  const finCerrada = 6 + largo
  const cuerpo = objeto.slice(0, objeto.length - 32)
  const mac = objeto.slice(objeto.length - 32)
  const rsa = await crypto.subtle.importKey("jwk", privada, { name: "RSA-OAEP", hash: "SHA-256" }, false, [
    "decrypt",
  ])
  const claves = new Uint8Array(
    await crypto.subtle.decrypt({ name: "RSA-OAEP" }, rsa, objeto.slice(6, finCerrada) as BufferSource),
  )
  const esperado = await macHmac(claves.slice(32), cuerpo)
  let d = 0
  for (let i = 0; i < 32; i++) d |= (esperado[i] ?? 0) ^ (mac[i] ?? 1)
  if (d !== 0) throw new Error("La copia está dañada o no es para esta llave")
  const aes = await crypto.subtle.importKey("raw", claves.slice(0, 32) as BufferSource, "AES-CBC", false, [
    "decrypt",
  ])
  const iv = objeto.slice(finCerrada, finCerrada + 16)
  return new Uint8Array(
    await crypto.subtle.decrypt({ name: "AES-CBC", iv }, aes, cuerpo.slice(finCerrada + 16) as BufferSource),
  )
}
