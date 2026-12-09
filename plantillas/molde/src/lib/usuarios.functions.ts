import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  accesoQuitado,
  aFilaUsuario,
  altaCompletada,
  BLOQUEO_NINGUNO,
  BLOQUEO_SIN_ACCESO,
  crearLimitador,
  envioEnlaceNuevo,
  ESPERA_ENLACE_NUEVO_MS,
  esAdministracion,
  esCorreoValido,
  MENSAJE_ENLACE_NUEVO,
  MENSAJE_SOLO_ADMINISTRACION,
  MENSAJE_ULTIMA_ADMINISTRACION,
  normalizarCorreo,
  ordenarUsuarios,
  PAPELES,
  papelDe,
  quedaOtraAdministracion,
  URL_ACTIVAR,
  type FilaUsuario,
  type Papel,
} from "@/lib/usuarios";

/*
 * Funciones de servidor para la lista de usuarios. Usan la clave de servicio
 * (solo en el servidor), así que cada una comprueba antes que quien llama tiene
 * sesión (`requireSupabaseAuth`), tiene acceso a la app (invitación, alta
 * completada y sin bloqueo) y el papel Administración (GRL-875).
 * El cliente de administración se importa dentro de cada handler: este archivo
 * también llega al navegador y la clave no puede ir con él.
 */

async function clienteAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Se comprueba contra Auth con la clave de servicio, no contra lo que trae el token. */
async function exigirAdministracion(userId: string) {
  const admin = await clienteAdmin();
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user || !esAdministracion(data.user)) {
    throw new Error(MENSAJE_SOLO_ADMINISTRACION);
  }
}

async function todosLosUsuarios() {
  const admin = await clienteAdmin();
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error("No se ha podido cargar la lista de usuarios.");
  return data.users;
}

const papel = z.enum(PAPELES as [Papel, ...Papel[]]);
const conCorreo = z.object({ correo: z.string().max(320), papel: papel.default("equipo") });
const soloCorreo = z.object({ correo: z.string().max(320) });
const conId = z.object({ id: z.string().uuid() });
const conPapel = z.object({ id: z.string().uuid(), papel });

export const listarUsuarios = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FilaUsuario[]> => {
    await exigirAdministracion(context.userId);
    const usuarios = await todosLosUsuarios();
    return ordenarUsuarios(usuarios.map(aFilaUsuario));
  });

export const invitarUsuario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((datos: unknown) => conCorreo.parse(datos))
  .handler(async ({ context, data }) => {
    await exigirAdministracion(context.userId);
    const correo = normalizarCorreo(data.correo);
    if (!esCorreoValido(correo)) throw new Error("Ese correo no es válido.");

    const usuarios = await todosLosUsuarios();
    const existente = usuarios.find((u) => normalizarCorreo(u.email ?? "") === correo);
    if (existente) {
      throw new Error(
        accesoQuitado(existente)
          ? "Ese correo ya está en la lista, sin acceso. Devuélveselo desde la lista."
          : "Ese correo ya tiene acceso o una invitación pendiente.",
      );
    }

    const admin = await clienteAdmin();
    const { data: invitado, error } = await admin.auth.admin.inviteUserByEmail(correo, {
      redirectTo: URL_ACTIVAR,
    });
    if (error || !invitado.user) throw new Error("No se ha podido enviar la invitación.");
    // El papel va en app_metadata, que solo escribe el servidor. Si falla, queda
    // «Equipo» (sin gestión de usuarios), que es lo seguro.
    if (data.papel !== "equipo") {
      const { error: errorPapel } = await admin.auth.admin.updateUserById(invitado.user.id, {
        app_metadata: { papel: data.papel },
      });
      if (errorPapel) {
        throw new Error(
          "Invitación enviada, pero no se ha podido guardar el papel. Cámbialo desde la lista.",
        );
      }
    }
    return { correo };
  });

export const reenviarInvitacion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((datos: unknown) => conId.parse(datos))
  .handler(async ({ context, data }) => {
    await exigirAdministracion(context.userId);
    const admin = await clienteAdmin();
    const { data: encontrado, error } = await admin.auth.admin.getUserById(data.id);
    const usuario = encontrado?.user;
    if (error || !usuario?.email) throw new Error("Ese usuario ya no existe.");
    if (accesoQuitado(usuario)) {
      throw new Error("Ese usuario no tiene acceso. Devuélveselo antes de reenviar la invitación.");
    }
    if (altaCompletada(usuario.user_metadata)) {
      throw new Error("Ese usuario ya está activo.");
    }

    const redirectTo = URL_ACTIVAR;
    // Si ya abrió el primer enlace, Supabase no deja invitarle otra vez:
    // se le manda el correo de elegir contraseña, que lleva a la misma pantalla.
    const { error: errorEnvio } = usuario.email_confirmed_at
      ? await admin.auth.resetPasswordForEmail(usuario.email, { redirectTo })
      : await admin.auth.admin.inviteUserByEmail(usuario.email, { redirectTo });
    if (errorEnvio) throw new Error("No se ha podido reenviar la invitación.");
    return { correo: usuario.email };
  });

/**
 * Quita el acceso sin borrar la cuenta: Supabase Auth la bloquea (no puede
 * iniciar sesión ni renovarla) y, desde ese momento, `tieneAcceso` y
 * `public.tiene_acceso_app()` le cierran la app y los datos aunque le quede
 * una sesión abierta. Lo que hizo se conserva y se le puede devolver el acceso.
 */
export const quitarAcceso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((datos: unknown) => conId.parse(datos))
  .handler(async ({ context, data }) => {
    await exigirAdministracion(context.userId);
    if (data.id === context.userId) {
      throw new Error("No puedes quitarte el acceso a ti mismo.");
    }
    if (!quedaOtraAdministracion(await todosLosUsuarios(), data.id)) {
      throw new Error(MENSAJE_ULTIMA_ADMINISTRACION);
    }
    const admin = await clienteAdmin();
    const { error } = await admin.auth.admin.updateUserById(data.id, {
      ban_duration: BLOQUEO_SIN_ACCESO,
    });
    if (error) throw new Error("No se ha podido quitar el acceso.");
    return { id: data.id };
  });

/** Levanta el bloqueo: la persona vuelve a entrar con su contraseña de siempre. */
export const devolverAcceso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((datos: unknown) => conId.parse(datos))
  .handler(async ({ context, data }) => {
    await exigirAdministracion(context.userId);
    const admin = await clienteAdmin();
    const { error } = await admin.auth.admin.updateUserById(data.id, {
      ban_duration: BLOQUEO_NINGUNO,
    });
    if (error) throw new Error("No se ha podido devolver el acceso.");
    return { id: data.id };
  });

/**
 * Cambia el papel. Nunca deja la app sin nadie de Administración con acceso:
 * a la última persona que lo es no se le puede quitar.
 */
export const cambiarPapel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((datos: unknown) => conPapel.parse(datos))
  .handler(async ({ context, data }) => {
    await exigirAdministracion(context.userId);
    const usuarios = await todosLosUsuarios();
    const usuario = usuarios.find((u) => u.id === data.id);
    if (!usuario) throw new Error("Ese usuario ya no existe.");
    if (papelDe(usuario) === data.papel) return { id: data.id, papel: data.papel };
    if (data.papel !== "administracion" && !quedaOtraAdministracion(usuarios, data.id)) {
      throw new Error(MENSAJE_ULTIMA_ADMINISTRACION);
    }
    const admin = await clienteAdmin();
    const { error } = await admin.auth.admin.updateUserById(data.id, {
      app_metadata: { papel: data.papel },
    });
    if (error) throw new Error("No se ha podido cambiar el papel.");
    return { id: data.id, papel: data.papel };
  });

const limitadorEnlaceNuevo = crearLimitador(ESPERA_ENLACE_NUEVO_MS);

/**
 * Pública (la usa quien llega a /activar con un enlace caducado, sin sesión).
 * Responde siempre lo mismo y solo manda correo a quien tiene invitación
 * (`invited_at`); nunca crea cuentas. Un envío por minuto por correo y por origen.
 */
export const pedirEnlaceNuevo = createServerFn({ method: "POST" })
  .inputValidator((datos: unknown) => soloCorreo.parse(datos))
  .handler(async ({ data }) => {
    const correo = normalizarCorreo(data.correo);
    if (!esCorreoValido(correo)) return { mensaje: MENSAJE_ENLACE_NUEVO };

    const origen =
      getRequest().headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconocido";
    // Se anotan los dos intentos a la vez para que ninguno quede sin límite.
    const correoLibre = limitadorEnlaceNuevo.intentar(`correo:${correo}`);
    const origenLibre = limitadorEnlaceNuevo.intentar(`origen:${origen}`);
    if (!correoLibre || !origenLibre) return { mensaje: MENSAJE_ENLACE_NUEVO };

    try {
      const usuarios = await todosLosUsuarios();
      const usuario = usuarios.find((u) => normalizarCorreo(u.email ?? "") === correo);
      const envio = envioEnlaceNuevo(usuario);
      if (usuario?.email && envio) {
        const admin = await clienteAdmin();
        const redirectTo = URL_ACTIVAR;
        if (envio === "recuperar") {
          await admin.auth.resetPasswordForEmail(usuario.email, { redirectTo });
        } else {
          await admin.auth.admin.inviteUserByEmail(usuario.email, { redirectTo });
        }
      }
    } catch {
      // Un fallo no debe distinguir correos: se responde igual.
    }
    return { mensaje: MENSAJE_ENLACE_NUEVO };
  });
