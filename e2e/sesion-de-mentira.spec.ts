import { expect, test } from "@playwright/test"
import { capturar, entrarConSesionDeMentira, pareceSupabase, USUARIO_DE_MENTIRA } from "../paquete/src/e2e"

// GRL-929: la sesión de mentira del kit, probada en un navegador de verdad contra la demo del kit.
// Las llamadas van a una dirección inventada: si algo se escapara a la red, fallaría.
const SUPABASE = "https://c--inventado-prod.lovable.cloud"

test("reconoce Supabase por la ruta, en cualquier dominio de fuera de la app", () => {
  expect(pareceSupabase(new URL(`${SUPABASE}/rest/v1/obras`), "http://127.0.0.1:4173")).toBe(true)
  expect(pareceSupabase(new URL("https://x.supabase.co/auth/v1/user"))).toBe(true)
  expect(pareceSupabase(new URL("http://127.0.0.1:4173/rest/v1/x"), "http://127.0.0.1:4173")).toBe(false)
  expect(pareceSupabase(new URL(`${SUPABASE}/assets/app.js`), "http://127.0.0.1:4173")).toBe(false)
})

test("la sesión de mentira responde como Supabase y apunta lo que la app escribe", async ({ page }) => {
  const { registro } = await entrarConSesionDeMentira(page, {
    tablas: {
      obras: [
        { id: 1, nombre: "Obra Norte", estado: "abierta" },
        { id: 2, nombre: "Obra Sur", estado: "cerrada" },
        { id: 3, nombre: "Nave Este", estado: "abierta" },
      ],
    },
    rpc: { tiene_rol: (cuerpo: unknown) => (cuerpo as { _rol?: string })?._rol === "administracion" },
  })
  const salidas: string[] = []
  page.on("request", (r) => {
    if (r.url().startsWith(SUPABASE)) salidas.push(r.url())
  })
  await page.goto("/")

  const r = await page.evaluate(async (base) => {
    const cab = { apikey: "inventada", Authorization: "Bearer inventada", "Content-Type": "application/json" }
    const json = (u: string, init?: RequestInit) => fetch(`${base}${u}`, { headers: cab, ...init }).then((x) => x.json())
    return {
      sesion: JSON.parse(localStorage.getItem("sb-inventado-auth-token") ?? "null"),
      usuario: await json("/auth/v1/user"),
      abiertas: await json("/rest/v1/obras?select=id,nombre&estado=eq.abierta&order=nombre.asc"),
      una: await fetch(`${base}/rest/v1/obras?id=eq.2`, { headers: { ...cab, Accept: "application/vnd.pgrst.object+json" } }).then((x) => x.json()),
      vacia: await json("/rest/v1/otra_tabla"),
      admin: await json("/rest/v1/rpc/tiene_rol", { method: "POST", body: JSON.stringify({ _rol: "administracion" }) }),
      encargado: await json("/rest/v1/rpc/tiene_rol", { method: "POST", body: JSON.stringify({ _rol: "encargado" }) }),
      alta: await fetch(`${base}/rest/v1/obras`, {
        method: "POST",
        headers: { ...cab, Prefer: "return=representation" },
        body: JSON.stringify({ nombre: "Obra nueva" }),
      }).then((x) => x.json()),
      cortada: (await fetch(`${base}/storage/v1/object/x`, { headers: cab })).status,
    }
  }, SUPABASE)

  expect(r.sesion.user.id).toBe(USUARIO_DE_MENTIRA.id)
  expect(r.usuario.email).toBe(USUARIO_DE_MENTIRA.email)
  expect(r.abiertas.map((o: { nombre: string }) => o.nombre)).toEqual(["Nave Este", "Obra Norte"])
  expect(r.una).toMatchObject({ id: 2, nombre: "Obra Sur" })
  expect(r.vacia).toEqual([])
  expect(r.admin).toBe(true)
  expect(r.encargado).toBe(false)
  expect(r.alta).toEqual([{ nombre: "Obra nueva" }])
  expect(r.cortada).toBe(404)
  expect(registro.map((p) => `${p.metodo} ${p.tipo} ${p.nombre}`)).toEqual([
    "POST rpc tiene_rol",
    "POST rpc tiene_rol",
    "POST tabla obras",
  ])
  expect(salidas.length).toBeGreaterThan(0)
})

test("capturar hace las fotos a 390 y 1440", async ({ page }, info) => {
  await page.goto("/")
  const rutas = await capturar(page, "kit-portada", { carpeta: info.outputPath("capturas") })
  expect(rutas.map((r) => r.split("/").pop())).toEqual(["kit-portada-390.png", "kit-portada-1440.png"])
})
