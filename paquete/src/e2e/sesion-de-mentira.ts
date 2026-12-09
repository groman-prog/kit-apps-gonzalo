/**
 * Sesión de mentira (GRL-929): entra en las pantallas de dentro de una app en las pruebas de Playwright, con datos
 * inventados y sin tocar la base de verdad.
 *
 * - Pone en el navegador una sesión inventada de Supabase (nunca una cuenta real) y responde a /auth/v1.
 * - Responde a /rest/v1 con las filas inventadas que se le pasan (filtros, orden y límite: ver consulta.ts) y a
 *   /rest/v1/rpc con los valores que se le pasan.
 * - Corta cualquier otra llamada a Supabase (también el tiempo real), para que nada salga a la base de verdad.
 * - Apunta lo que la app intenta escribir (POST, PATCH, DELETE, RPC) para comprobarlo después.
 *
 * Vive solo en las pruebas (e2e/): nunca se importa desde src/, así que no llega a la app publicada.
 * No cubre lo que la app lee desde el servidor (funciones de servidor): esas pantallas necesitan su propia simulación.
 */
import type { Page, Route } from "@playwright/test"
import { consultar, type Fila } from "./consulta.js"

export type UsuarioDeMentira = { id: string; email: string; [clave: string]: unknown }

export const USUARIO_DE_MENTIRA: UsuarioDeMentira = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "prueba@ejemplo.invalid",
}

/** Lo que la app ha intentado escribir o llamar. */
export type Peticion = { metodo: string; tipo: "tabla" | "rpc" | "funcion"; nombre: string; cuerpo: unknown; url: string }

type ValorORespuesta = unknown | ((cuerpo: unknown, url: URL) => unknown)

export type OpcionesSesion = {
  usuario?: UsuarioDeMentira
  /** Filas inventadas por tabla o vista. Las que no estén, vacías. */
  tablas?: Record<string, Fila[]>
  /** Respuesta de cada función de la base (rpc): un valor o una función que la calcula. */
  rpc?: Record<string, ValorORespuesta>
  /** Respuesta de las funciones que no estén en rpc. Por defecto, null. */
  rpcPorDefecto?: unknown
  /** Respuesta de las funciones de borde (/functions/v1/<nombre>). Por defecto, {}. */
  funciones?: Record<string, ValorORespuesta>
  /**
   * Qué llamadas son de Supabase. Por defecto, cualquier dirección de fuera de la app cuya ruta empiece por
   * /auth/v1/, /rest/v1/, /functions/v1/, /storage/v1/ o /realtime/v1/, sea cual sea el dominio.
   */
  esSupabase?: (url: URL) => boolean
}

const RUTAS_SUPABASE = /^\/(?:auth|rest|functions|storage|realtime)\/v1\//

/** Por defecto: fuera de la app (otro host) y con una ruta de Supabase. */
export function pareceSupabase(url: URL, origenApp?: string): boolean {
  return RUTAS_SUPABASE.test(url.pathname) && (!origenApp || url.origin !== origenApp)
}

function b64(objeto: object): string {
  // btoa existe en el navegador y en Node 16+; el texto es ASCII (ids y correos inventados).
  return btoa(JSON.stringify(objeto)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

/** Sesión inventada de Supabase, con un token sin firma que caduca en 2100. */
export function crearSesionDeMentira(usuario: UsuarioDeMentira = USUARIO_DE_MENTIRA) {
  const caduca = 4_102_444_800
  const user = { aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, ...usuario }
  return {
    access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: usuario.id, email: usuario.email, role: "authenticated", aud: "authenticated", exp: caduca })}.sin-firma`,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: caduca,
    refresh_token: "sin-uso",
    user,
  }
}

function cuerpoDe(route: Route): unknown {
  const datos = route.request().postData()
  if (!datos) return null
  try {
    return JSON.parse(datos)
  } catch {
    return datos
  }
}

function resolver(valor: ValorORespuesta, cuerpo: unknown, url: URL): unknown {
  return typeof valor === "function" ? (valor as (c: unknown, u: URL) => unknown)(cuerpo, url) : valor
}

/**
 * Entra con la sesión de mentira. Llámalo antes del primer page.goto.
 * Devuelve el registro de lo que la app intenta escribir o llamar.
 */
export async function entrarConSesionDeMentira(page: Page, opciones: OpcionesSesion = {}): Promise<{ registro: Peticion[] }> {
  const sesion = crearSesionDeMentira(opciones.usuario)
  const tablas = opciones.tablas ?? {}
  const registro: Peticion[] = []
  // El origen de la app se sabe al navegar; hasta entonces, cualquier host con ruta de Supabase cuenta.
  const origenApp = () => {
    try {
      const u = page.url()
      return u.startsWith("http") ? new URL(u).origin : undefined
    } catch {
      return undefined
    }
  }
  const esSupabase = opciones.esSupabase ?? ((url: URL) => pareceSupabase(url, origenApp()))

  await page.addInitScript((s) => {
    const original = Storage.prototype.getItem
    Storage.prototype.getItem = function (clave: string) {
      return /^sb-.*-auth-token$/.test(clave) ? JSON.stringify(s) : original.call(this, clave)
    }
  }, sesion)

  // Playwright usa la ruta registrada en último lugar: primero el corte de todo lo demás, luego lo que se atiende.
  await page.route(esSupabase, (route) => route.fulfill({ status: 404, json: { message: "Cortado por la sesión de mentira" } }))

  // Tiempo real (WebSocket): se queda abierto y callado, sin llegar nunca a la base de verdad.
  await page.routeWebSocket(
    (url) => esSupabase(new URL(url.href.replace(/^ws/, "http"))),
    () => {},
  )

  await page.route((url) => esSupabase(url) && url.pathname.startsWith("/auth/v1/"), (route) => {
    const ruta = new URL(route.request().url()).pathname
    if (ruta.endsWith("/user")) return route.fulfill({ json: sesion.user })
    if (ruta.endsWith("/token")) return route.fulfill({ json: sesion })
    if (ruta.endsWith("/logout")) return route.fulfill({ status: 204, body: "" })
    return route.fulfill({ json: {} })
  })

  await page.route((url) => esSupabase(url) && url.pathname.startsWith("/functions/v1/"), (route) => {
    const url = new URL(route.request().url())
    const nombre = url.pathname.replace(/^\/functions\/v1\//, "")
    const cuerpo = cuerpoDe(route)
    registro.push({ metodo: route.request().method(), tipo: "funcion", nombre, cuerpo, url: url.href })
    return route.fulfill({ json: resolver(opciones.funciones?.[nombre] ?? {}, cuerpo, url) ?? null })
  })

  await page.route((url) => esSupabase(url) && url.pathname.startsWith("/rest/v1/"), (route) => {
    const peticion = route.request()
    const url = new URL(peticion.url())
    const metodo = peticion.method()
    const nombre = url.pathname.replace(/^\/rest\/v1\//, "")
    const cuerpo = cuerpoDe(route)

    if (nombre.startsWith("rpc/")) {
      const fn = nombre.slice(4)
      registro.push({ metodo, tipo: "rpc", nombre: fn, cuerpo, url: url.href })
      const valor = fn in (opciones.rpc ?? {}) ? opciones.rpc![fn] : opciones.rpcPorDefecto ?? null
      return route.fulfill({ json: resolver(valor, cuerpo, url) ?? null })
    }

    if (metodo === "GET" || metodo === "HEAD") {
      const { filas, total } = consultar(tablas[nombre] ?? [], url.searchParams)
      const cabeceras = { "content-range": `${filas.length ? `0-${filas.length - 1}` : "*"}/${total}` }
      if ((peticion.headers()["accept"] ?? "").includes("vnd.pgrst.object")) {
        // Igual que PostgREST: supabase-js reconoce «0 rows» y en maybeSingle() lo convierte en null.
        if (filas.length !== 1) {
          return route.fulfill({
            status: 406,
            json: {
              code: "PGRST116",
              details: `The result contains ${filas.length} rows`,
              hint: null,
              message: "JSON object requested, multiple (or no) rows returned",
            },
          })
        }
        return route.fulfill({ json: filas[0], headers: cabeceras })
      }
      return route.fulfill({ json: metodo === "HEAD" ? [] : filas, headers: cabeceras })
    }

    registro.push({ metodo, tipo: "tabla", nombre, cuerpo, url: url.href })
    const devuelve = (peticion.headers()["prefer"] ?? "").includes("return=representation")
    if (!devuelve) return route.fulfill({ status: 204, body: "" })
    const filas = Array.isArray(cuerpo) ? cuerpo : cuerpo ? [cuerpo] : []
    const objeto = (peticion.headers()["accept"] ?? "").includes("vnd.pgrst.object")
    return route.fulfill({ status: metodo === "POST" ? 201 : 200, json: objeto ? (filas[0] ?? null) : filas })
  })

  return { registro }
}
