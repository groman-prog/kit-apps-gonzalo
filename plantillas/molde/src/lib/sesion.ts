import { redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { accesoQuitado, altaCompletada, esAdministracion, tieneAcceso } from "@/lib/usuarios";

export interface UsuarioSesion {
  id: string;
  correo: string;
  /** Para enseñar u ocultar «Usuarios»; las funciones de servidor lo comprueban otra vez. */
  esAdministracion: boolean;
}

/**
 * Para el `beforeLoad` de las pantallas privadas (con `ssr: false`, porque la
 * sesión vive en el navegador). Sin sesión, sin invitación o sin acceso, a
 * /login; con la invitación a medias, a /activar para que elija su contraseña.
 * Es solo para la interfaz: los datos los protege el servidor.
 */
export async function requerirSesion(href: string): Promise<{ usuario: UsuarioSesion }> {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session) {
    throw redirect({ to: "/login", search: { redirect: href } });
  }
  if (!session.user.invited_at || accesoQuitado(session.user)) {
    // Cuenta creada sin invitación, o a la que se le ha quitado el acceso: fuera.
    await supabase.auth.signOut();
    throw redirect({ to: "/login", search: { redirect: href } });
  }
  if (!altaCompletada(session.user.user_metadata)) {
    throw redirect({ to: "/activar" });
  }
  return {
    usuario: {
      id: session.user.id,
      correo: session.user.email ?? "",
      esAdministracion: esAdministracion(session.user),
    },
  };
}

/** Para /login: ya tiene sesión válida y puede pasar directamente. */
export async function sesionValida(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return data.session ? tieneAcceso(data.session.user) : false;
}
