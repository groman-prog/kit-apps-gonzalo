/**
 * Lógica pura de entrar y usuarios (acceso solo por invitación). Sale de CSE (ficha «Entrar y
 * usuarios», GRL-834) y vive en la caja común desde GRL-931: cada app solo pone su dirección publicada.
 *
 * No hay tabla propia: el estado sale de los datos de Supabase Auth.
 * - «Invitado»: tiene invitación, pero aún no ha elegido su contraseña.
 * - «Activo»: ya ha elegido su contraseña (marca `alta_completada` en sus metadatos).
 * - «Sin acceso»: se le ha quitado el acceso. La cuenta no se borra (queda el
 *   rastro de lo que hizo) y se le puede devolver: Supabase Auth la guarda como
 *   bloqueada (`banned_until`).
 *
 * Papeles (ficha «Entrar y usuarios», GRL-834/GRL-875): «Administración» o
 * «Equipo». Solo Administración gestiona usuarios. El papel se guarda en
 * `app_metadata.papel` de Supabase Auth, que solo cambia el servidor con la
 * clave de servicio (el propio usuario no puede tocarlo). Sin papel, «Equipo».
 */

import { formatoMomento } from "../formato.js"

export type EstadoUsuario = "invitado" | "activo" | "sin_acceso"

export type Papel = "administracion" | "equipo"

export const PAPELES: readonly Papel[] = ["administracion", "equipo"]

export const ETIQUETA_PAPEL: Record<Papel, string> = {
  administracion: "Administración",
  equipo: "Equipo",
}

export const DESCRIPCION_PAPEL: Record<Papel, string> = {
  administracion: "Todo, incluidos los usuarios.",
  equipo: "Todo menos los usuarios.",
}

export const MENSAJE_SOLO_ADMINISTRACION = "Solo Administración puede gestionar los usuarios."

export const MENSAJE_ULTIMA_ADMINISTRACION =
  "Es la única persona de Administración. Da antes ese papel a otra persona."

/**
 * Pantalla «Elige tu contraseña» a la que llevan los enlaces de los correos (invitación y elegir
 * contraseña). Siempre la dirección publicada de la app, nunca la que diga el navegador o la petición.
 */
export function urlActivar(urlPublicada: string): string {
  return `${urlPublicada.replace(/\/+$/, "")}/activar`
}

/** Lo que entiende Supabase Auth (`ban_duration`): 100 años, porque no tiene «para siempre». */
export const BLOQUEO_SIN_ACCESO = "876000h"
export const BLOQUEO_NINGUNO = "none"

/** Lo mínimo de un usuario de Supabase Auth que necesita esta lógica. */
export interface UsuarioAuth {
  id: string
  email?: string | null
  invited_at?: string | null
  created_at?: string | null
  last_sign_in_at?: string | null
  banned_until?: string | null
  user_metadata?: Record<string, unknown> | null
  app_metadata?: Record<string, unknown> | null
}

export interface FilaUsuario {
  id: string
  correo: string
  estado: EstadoUsuario
  papel: Papel
  invitadoEn: string | null
  ultimoAcceso: string | null
}

export const MARCA_ALTA_COMPLETADA = "alta_completada"

/** Igual en las cuatro apps (Gonzalo, 5 dic 2026). Las contraseñas de antes siguen valiendo. */
export const LONGITUD_MINIMA_CONTRASENA = 8

export function altaCompletada(metadata: Record<string, unknown> | null | undefined): boolean {
  return metadata?.[MARCA_ALTA_COMPLETADA] === true
}

/**
 * Se le ha quitado el acceso: el bloqueo sigue en vigor. Una fecha que no se
 * entiende cuenta como bloqueo, para no abrir la puerta por error.
 */
export function accesoQuitado(usuario: Pick<UsuarioAuth, "banned_until">, ahora: Date = new Date()): boolean {
  if (!usuario.banned_until) return false
  const hasta = new Date(usuario.banned_until).getTime()
  return Number.isNaN(hasta) || hasta > ahora.getTime()
}

/**
 * Puede usar la app: lo invitaron (Supabase guarda `invited_at`), ya eligió
 * contraseña y no se le ha quitado el acceso. La marca de alta la puede tocar
 * el propio usuario, pero `invited_at` y el bloqueo no: así una cuenta creada
 * sin invitación nunca entra y una sin acceso tampoco.
 * Mismo criterio que `public.tiene_acceso_app()` en la base de datos.
 */
export function tieneAcceso(
  usuario: Pick<UsuarioAuth, "invited_at" | "user_metadata" | "banned_until">,
): boolean {
  return Boolean(usuario.invited_at) && altaCompletada(usuario.user_metadata) && !accesoQuitado(usuario)
}

/** Papel guardado por el servidor; cualquier otro valor (o ninguno) es «Equipo». */
export function papelDe(usuario: Pick<UsuarioAuth, "app_metadata">): Papel {
  return usuario.app_metadata?.["papel"] === "administracion" ? "administracion" : "equipo"
}

export function esPapel(valor: unknown): valor is Papel {
  return valor === "administracion" || valor === "equipo"
}

/** Puede gestionar usuarios: tiene acceso a la app y el papel Administración. */
export function esAdministracion(
  usuario: Pick<UsuarioAuth, "invited_at" | "user_metadata" | "banned_until" | "app_metadata">,
): boolean {
  return tieneAcceso(usuario) && papelDe(usuario) === "administracion"
}

/**
 * La app nunca se queda sin nadie de Administración con acceso: antes de quitar
 * el acceso o el papel a `id`, tiene que quedar otra persona que lo sea.
 */
export function quedaOtraAdministracion(usuarios: UsuarioAuth[], id: string): boolean {
  return usuarios.some((u) => u.id !== id && esAdministracion(u))
}

export function estadoUsuario(usuario: UsuarioAuth): EstadoUsuario {
  if (accesoQuitado(usuario)) return "sin_acceso"
  return altaCompletada(usuario.user_metadata) ? "activo" : "invitado"
}

export const ETIQUETA_ESTADO: Record<EstadoUsuario, string> = {
  invitado: "Invitado",
  activo: "Activo",
  sin_acceso: "Sin acceso",
}

export function aFilaUsuario(usuario: UsuarioAuth): FilaUsuario {
  const estado = estadoUsuario(usuario)
  return {
    id: usuario.id,
    correo: (usuario.email ?? "").toLowerCase(),
    estado,
    papel: papelDe(usuario),
    invitadoEn: usuario.invited_at ?? usuario.created_at ?? null,
    // Abrir el enlace de invitación ya cuenta como entrada en Auth: solo vale la de quien completó el alta.
    ultimoAcceso: altaCompletada(usuario.user_metadata) ? (usuario.last_sign_in_at ?? null) : null,
  }
}

const ORDEN_ESTADO: Record<EstadoUsuario, number> = {
  invitado: 0,
  activo: 1,
  sin_acceso: 2,
}

/** Invitados primero (para no olvidarlos), al final los que no tienen acceso; dentro, por correo. */
export function ordenarUsuarios(filas: FilaUsuario[]): FilaUsuario[] {
  return [...filas].sort((a, b) => {
    if (a.estado !== b.estado) return ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado]
    return a.correo.localeCompare(b.correo, "es")
  })
}

export function normalizarCorreo(correo: string): string {
  return correo.trim().toLowerCase()
}

const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function esCorreoValido(correo: string): boolean {
  return PATRON_CORREO.test(normalizarCorreo(correo))
}

/** Devuelve el error que se enseña bajo el campo, o `null` si la contraseña vale. */
export function validarContrasena(contrasena: string, repetida: string): string | null {
  if (contrasena.length < LONGITUD_MINIMA_CONTRASENA) {
    return `La contraseña tiene que tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres.`
  }
  if (contrasena !== repetida) {
    return "Las dos contraseñas no coinciden."
  }
  return null
}

/**
 * Traduce los errores de Supabase Auth al iniciar sesión. Nunca dice si un
 * correo existe o no, para no revelar quién tiene acceso.
 */
export function mensajeErrorInicioSesion(mensaje: string | undefined | null): string {
  const texto = (mensaje ?? "").toLowerCase()
  if (texto.includes("rate limit") || texto.includes("too many")) {
    return "Demasiados intentos. Espera unos minutos y vuelve a probar."
  }
  if (texto.includes("network") || texto.includes("fetch")) {
    return "No hay conexión con el servidor. Revisa tu conexión y vuelve a probar."
  }
  return "El correo o la contraseña no son correctos."
}

/**
 * Traduce los errores de Supabase Auth al guardar una contraseña nueva. Lovable
 * Cloud la rechaza si aparece en listas de contraseñas robadas («weak password»).
 */
export function mensajeErrorContrasenaNueva(mensaje: string | undefined | null): string {
  const texto = (mensaje ?? "").toLowerCase()
  if (texto.includes("different from the old")) {
    return "La contraseña nueva tiene que ser distinta de la anterior."
  }
  if (texto.includes("pwned") || texto.includes("weak") || texto.includes("leaked")) {
    return "Esta contraseña aparece en listas de contraseñas robadas. Elige otra."
  }
  return "No se ha podido guardar la contraseña. Vuelve a probar."
}

/** Solo rutas internas: evita que `?redirect=` mande a otra web. */
export function destinoSeguro(redirect: unknown): string {
  if (typeof redirect !== "string") return "/"
  if (!redirect.startsWith("/") || redirect.startsWith("//") || redirect.startsWith("/\\")) {
    return "/"
  }
  if (redirect.startsWith("/login") || redirect.startsWith("/activar")) return "/"
  return redirect
}

/** «Hoy, 09:40», «Ayer, 17:12», «21 oct» o «21 oct 2025»; una raya si no hay fecha. */
export function fechaCorta(iso: string | null | undefined, ahora: Date = new Date()): string {
  return formatoMomento(iso, ahora) || "—"
}

/** Mensaje único al pedir un enlace nuevo: nunca dice si el correo está dado de alta. */
export const MENSAJE_ENLACE_NUEVO = "Si ese correo tiene acceso, te llegará un enlace nuevo."

/** Espera entre dos envíos de enlace nuevo (por correo y por origen). */
export const ESPERA_ENLACE_NUEVO_MS = 60_000

/**
 * Qué correo se manda a quien pide un enlace nuevo. `null` = no se manda nada:
 * sin `invited_at` la cuenta no nació de una invitación y nunca recibe enlace.
 */
export function envioEnlaceNuevo(
  usuario: (Pick<UsuarioAuth, "invited_at"> & { email_confirmed_at?: string | null }) | undefined,
): "invitar" | "recuperar" | null {
  if (!usuario?.invited_at) return null
  // Si ya abrió el primer enlace, Supabase no deja invitarle otra vez.
  return usuario.email_confirmed_at ? "recuperar" : "invitar"
}

/**
 * Limitador en memoria: una vez por clave y ventana. `intentar` devuelve true
 * si toca enviar y anota el intento; false si aún no ha pasado la espera.
 */
export function crearLimitador(esperaMs: number) {
  const ultimos = new Map<string, number>()
  return {
    intentar(clave: string, ahora: number = Date.now()): boolean {
      for (const [k, t] of ultimos) if (ahora - t >= esperaMs) ultimos.delete(k)
      if (ultimos.has(clave)) return false
      ultimos.set(clave, ahora)
      return true
    },
  }
}
