// Pruebas de la copia diaria común (GRL-832; desde Terrats). Datos ficticios; ninguna llamada real a Scaleway.
import { describe, expect, it } from "vitest"
import { cifrar, descifrar, leerLlavePublica } from "./cifrado.js"
import {
  ejecutarCopia,
  esTablaCopiable,
  MAX_ARCHIVOS_NUEVOS,
  type ArchivoCopiado,
  type ArchivoOrigen,
  type Dependencias,
  type ResumenCopia,
} from "./copia.js"
import { progresoEnMemoria } from "./progreso-memoria.js"
import { crearAlmacen, CONTENEDOR, fechaRetencion } from "./s3.js"

const dec = new TextDecoder()
const enc = new TextEncoder()

async function parDeLlaves() {
  const par = await crypto.subtle.generateKey(
    { name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["encrypt", "decrypt"],
  )
  const privada = (await crypto.subtle.exportKey("jwk", par.privateKey)) as JsonWebKey
  const publica = await crypto.subtle.exportKey("jwk", par.publicKey)
  return { privada, publica: JSON.stringify({ kty: "RSA", n: publica.n, e: publica.e }) }
}

const SECRETO_ACCESO = "ACCESO-FICTICIO-12345"
const SECRETO_CLAVE = "SECRETO-FICTICIO-67890" // gitleaks:allow (valor inventado para la prueba)

function montar(opciones: {
  ahora: string
  archivos?: ArchivoOrigen[]
  copiados?: ArchivoCopiado[]
  filas?: Record<string, Record<string, unknown>[]>
}) {
  const subidas: Array<{ clave: string; bytes: Uint8Array }> = []
  const anotados: ArchivoCopiado[] = []
  const resumenes: ResumenCopia[] = []
  let descargas = 0
  const contenido: Record<string, string> = {}
  const filas = opciones.filas ?? {
    obra: [{ id: 1, codigo: "OBRA-X1" }],
    trabajador: [{ id: 1, codigo: "EMP-001", token_acceso: SECRETO_CLAVE }],
    clave_lectura_control_center: [{ id: true, secreto_hash: "hash" }],
    fichaje_tramo_vista: [{ id: 9 }],
  }
  const dep = async (llave: string): Promise<Dependencias> => ({
    app: "terrats",
    progreso: progresoEnMemoria(),
    fuente: {
      tablas: async () => Object.keys(filas),
      async *filas(t) {
        yield filas[t] ?? []
      },
      archivos: async () => opciones.archivos ?? [],
      descargar: async (a) => {
        descargas++
        return enc.encode(contenido[a.nombre] ?? `contenido de ${a.nombre}`)
      },
    },
    registro: {
      archivosCopiados: async () => opciones.copiados ?? [],
      anotarArchivo: async (a) => void anotados.push(a),
      anotarCopia: async (r) => void resumenes.push(r),
    },
    almacen: { subir: async (clave, bytes) => void subidas.push({ clave, bytes }) },
    llavePublica: leerLlavePublica(llave),
    ahora: () => new Date(opciones.ahora),
    valoresSecretos: [SECRETO_ACCESO, SECRETO_CLAVE],
  })
  return { dep, subidas, anotados, resumenes, descargas: () => descargas }
}

describe("copia diaria", () => {
  it("sube los datos cifrados a diarias/terrats/AAAA-MM-DD/ y no entran tablas ni columnas secretas", async () => {
    const { privada, publica } = await parDeLlaves()
    const m = montar({ ahora: "2026-12-10T01:30:00Z" })
    const r = await ejecutarCopia(await m.dep(publica))
    const claves = m.subidas.map((s) => s.clave).sort()
    expect(claves).toEqual([
      "diarias/terrats/2026-12-10/datos/obra.ndjson.enc",
      "diarias/terrats/2026-12-10/datos/trabajador.ndjson.enc",
      "diarias/terrats/2026-12-10/manifiesto.json.enc",
    ])
    expect(r.mensual).toBe(false)
    expect(m.resumenes).toHaveLength(1)
    const t = m.subidas.find((s) => s.clave.endsWith("datos/trabajador.ndjson.enc"))!
    const plano = dec.decode(await descifrar(t.bytes, privada))
    expect(plano).toContain("EMP-001")
    expect(plano).not.toContain("token_acceso")
    expect(plano).not.toContain(SECRETO_CLAVE)
    const man = JSON.parse(
      dec.decode(
        await descifrar(m.subidas.find((s) => s.clave.endsWith("manifiesto.json.enc"))!.bytes, privada),
      ),
    )
    expect(man.columnas_omitidas).toEqual(["token_acceso"])
    expect(man.tablas.map((x: { tabla: string }) => x.tabla)).toEqual(["obra", "trabajador"])
    expect(esTablaCopiable("clave_lectura_control_center")).toBe(false)
    expect(esTablaCopiable("fichaje_tramo_vista")).toBe(false)
  })

  it("lo subido va cifrado: sin la llave privada no se lee nada, y con ella sí", async () => {
    const { privada, publica } = await parDeLlaves()
    const m = montar({ ahora: "2026-12-10T01:30:00Z" })
    await ejecutarCopia(await m.dep(publica))
    for (const s of m.subidas) {
      expect(dec.decode(s.bytes)).not.toContain("EMP-001")
      expect(dec.decode(s.bytes).startsWith("TCP1")).toBe(true)
    }
    const otra = await parDeLlaves()
    await expect(descifrar(m.subidas[0]!.bytes, otra.privada)).rejects.toThrow()
    expect(dec.decode(await descifrar(m.subidas[0]!.bytes, privada))).toContain("OBRA-X1")
  })

  it("detecta una copia manipulada", async () => {
    const { privada, publica } = await parDeLlaves()
    const c = await cifrar(enc.encode("hola"), leerLlavePublica(publica))
    c[c.length - 40] = (c[c.length - 40] ?? 0) ^ 1
    await expect(descifrar(c, privada)).rejects.toThrow()
  })

  it("copia los archivos una sola vez, con nombre por huella, y los incluye en el manifiesto", async () => {
    const { privada, publica } = await parDeLlaves()
    const archivos: ArchivoOrigen[] = [
      { bucket: "tickets", nombre: "u1/a.jpg", huella: "e1", tamano: 10 },
      { bucket: "contratos", nombre: "c1.pdf", huella: "e2", tamano: 10 },
    ]
    const primera = montar({ ahora: "2026-12-10T01:30:00Z", archivos })
    await ejecutarCopia(await primera.dep(publica))
    const objetosArchivo = primera.subidas.filter((s) => s.clave.startsWith("archivos/terrats/"))
    expect(objetosArchivo).toHaveLength(2)
    expect(objetosArchivo[0]!.clave).toMatch(/^archivos\/terrats\/[0-9a-f]{64}\.enc$/)
    expect(primera.anotados).toHaveLength(2)
    expect(dec.decode(await descifrar(objetosArchivo[0]!.bytes, privada))).toContain("contenido de")

    // Segunda noche: ya están en el registro, no se descargan ni se vuelven a subir.
    const segunda = montar({ ahora: "2026-12-11T01:30:00Z", archivos, copiados: primera.anotados })
    const r = await ejecutarCopia(await segunda.dep(publica))
    expect(segunda.descargas()).toBe(0)
    expect(segunda.subidas.filter((s) => s.clave.startsWith("archivos/"))).toHaveLength(0)
    expect(r.archivos_nuevos).toBe(0)
    const man = JSON.parse(
      dec.decode(
        await descifrar(segunda.subidas.find((s) => s.clave.endsWith("manifiesto.json.enc"))!.bytes, privada),
      ),
    )
    expect(man.archivos).toHaveLength(2)
    expect(man.archivos[0].objeto).toMatch(/^archivos\/terrats\//)
  })

  it("no sube dos veces el mismo contenido aunque tenga otro nombre", async () => {
    const { publica } = await parDeLlaves()
    const archivos: ArchivoOrigen[] = [
      { bucket: "tickets", nombre: "a.jpg", huella: "e1", tamano: 5 },
      { bucket: "tickets", nombre: "b.jpg", huella: "e2", tamano: 5 },
    ]
    const m = montar({ ahora: "2026-12-10T01:30:00Z", archivos })
    const base = await m.dep(publica)
    base.fuente.descargar = async () => enc.encode("igual")
    await ejecutarCopia(base)
    expect(m.subidas.filter((s) => s.clave.startsWith("archivos/"))).toHaveLength(1)
    expect(m.anotados).toHaveLength(2)
  })

  it("limita los archivos nuevos por noche y anota los fallidos sin parar la copia", async () => {
    const { publica } = await parDeLlaves()
    const archivos: ArchivoOrigen[] = Array.from({ length: MAX_ARCHIVOS_NUEVOS + 2 }, (_, i) => ({
      bucket: "t",
      nombre: `f${i}`,
      huella: "h",
      tamano: 3,
    }))
    archivos.push({ bucket: "t", nombre: "enorme", huella: "h", tamano: 10 ** 9 })
    const m = montar({ ahora: "2026-12-10T01:30:00Z", archivos })
    const r = await ejecutarCopia(await m.dep(publica))
    expect(r.archivos_nuevos).toBe(MAX_ARCHIVOS_NUEVOS)
    expect(r.archivos_pendientes).toBe(2)
    expect(r.archivos_fallidos).toBe(1)
  })

  it("el día 1 sube además a mensuales/terrats/AAAA-MM/ (usa la fecha de Madrid)", async () => {
    const { publica } = await parDeLlaves()
    // 30 nov 23:30 UTC ya es 1 dic en Madrid.
    const m = montar({ ahora: "2026-11-30T23:30:00Z" })
    const r = await ejecutarCopia(await m.dep(publica))
    expect(r.mensual).toBe(true)
    const claves = m.subidas.map((s) => s.clave)
    expect(claves).toContain("diarias/terrats/2026-12-01/datos/obra.ndjson.enc")
    expect(claves).toContain("mensuales/terrats/2026-12/datos/obra.ndjson.enc")
    expect(claves).toContain("mensuales/terrats/2026-12/manifiesto.json.enc")
  })

  it("aborta si en lo que se va a subir aparece el valor de una clave", async () => {
    const { publica } = await parDeLlaves()
    const m = montar({
      ahora: "2026-12-10T01:30:00Z",
      filas: { obra: [{ id: 1, nombre: `x ${SECRETO_ACCESO} y` }] },
    })
    await expect(ejecutarCopia(await m.dep(publica))).rejects.toThrow(/clave o secreto/)
    expect(m.subidas).toHaveLength(0)
  })

  it("rechaza una llave que traiga la parte privada", async () => {
    const { privada } = await parDeLlaves()
    expect(() => leerLlavePublica(JSON.stringify(privada))).toThrow(/privada/)
  })
})

describe("subida a Scaleway", () => {
  it("lleva retención COMPLIANCE de 30 días, el contenedor correcto y firma sin filtrar el secreto", async () => {
    const ahora = new Date("2026-12-10T01:30:00Z")
    const vistas: Array<{ url: string; init: RequestInit }> = []
    const almacen = crearAlmacen({
      acceso: SECRETO_ACCESO,
      secreto: SECRETO_CLAVE,
      ahora: () => ahora,
      fetch: (async (url: string, init: RequestInit) => {
        vistas.push({ url, init })
        return new Response("", { status: 200 })
      }) as unknown as typeof fetch,
    })
    await almacen.subir("diarias/terrats/2026-12-10/datos/obra.ndjson.enc", new Uint8Array([1, 2, 3]))
    const { url, init } = vistas[0]!
    const h = init.headers as Record<string, string>
    expect(url).toBe(
      `https://s3.fr-par.scw.cloud/${CONTENEDOR}/diarias/terrats/2026-12-10/datos/obra.ndjson.enc`,
    )
    expect(h["x-amz-object-lock-mode"]).toBe("COMPLIANCE")
    expect(h["x-amz-object-lock-retain-until-date"]).toBe("2027-01-09T01:30:00Z")
    expect(h["x-amz-object-lock-retain-until-date"]).toBe(fechaRetencion(ahora))
    expect(h["Authorization"]).toContain(`Credential=${SECRETO_ACCESO}/20261210/fr-par/s3/aws4_request`)
    expect(h["Authorization"]).toContain("x-amz-object-lock-mode")
    expect(JSON.stringify(vistas)).not.toContain(SECRETO_CLAVE)
  })

  it("llama a fetch suelto, sin colgarlo de otro objeto (en Cloudflare daría «Illegal invocation»)", async () => {
    const almacen = crearAlmacen({
      acceso: "a",
      secreto: "b",
      ahora: () => new Date(),
      fetch: async function (this: unknown) {
        if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation")
        return new Response("", { status: 200 })
      } as unknown as typeof fetch,
    })
    await expect(almacen.subir("diarias/x", new Uint8Array([1]))).resolves.toBeUndefined()
  })

  it("si Scaleway rechaza, falla con el código y sin el cuerpo", async () => {
    const almacen = crearAlmacen({
      acceso: "a",
      secreto: "b",
      ahora: () => new Date(),
      fetch: (async () =>
        new Response("<Error><Code>AccessDenied</Code><Message>x</Message></Error>", {
          status: 403,
        })) as unknown as typeof fetch,
    })
    await expect(almacen.subir("diarias/x", new Uint8Array())).rejects.toThrow(/HTTP 403 \(AccessDenied\)/)
  })
})
