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
export type EstadoUsuario = "invitado" | "activo" | "sin_acceso";
export type Papel = "administracion" | "equipo";
export declare const PAPELES: readonly Papel[];
export declare const ETIQUETA_PAPEL: Record<Papel, string>;
export declare const DESCRIPCION_PAPEL: Record<Papel, string>;
export declare const MENSAJE_SOLO_ADMINISTRACION = "Solo Administraci\u00F3n puede gestionar los usuarios.";
export declare const MENSAJE_ULTIMA_ADMINISTRACION = "Es la \u00FAnica persona de Administraci\u00F3n. Da antes ese papel a otra persona.";
/**
 * Pantalla «Elige tu contraseña» a la que llevan los enlaces de los correos (invitación y elegir
 * contraseña). Siempre la dirección publicada de la app, nunca la que diga el navegador o la petición.
 */
export declare function urlActivar(urlPublicada: string): string;
/** Lo que entiende Supabase Auth (`ban_duration`): 100 años, porque no tiene «para siempre». */
export declare const BLOQUEO_SIN_ACCESO = "876000h";
export declare const BLOQUEO_NINGUNO = "none";
/** Lo mínimo de un usuario de Supabase Auth que necesita esta lógica. */
export interface UsuarioAuth {
    id: string;
    email?: string | null;
    invited_at?: string | null;
    created_at?: string | null;
    last_sign_in_at?: string | null;
    banned_until?: string | null;
    user_metadata?: Record<string, unknown> | null;
    app_metadata?: Record<string, unknown> | null;
}
export interface FilaUsuario {
    id: string;
    correo: string;
    estado: EstadoUsuario;
    papel: Papel;
    invitadoEn: string | null;
    ultimoAcceso: string | null;
}
export declare const MARCA_ALTA_COMPLETADA = "alta_completada";
/** Igual en las cuatro apps (Gonzalo, 5 dic 2026). Las contraseñas de antes siguen valiendo. */
export declare const LONGITUD_MINIMA_CONTRASENA = 8;
export declare function altaCompletada(metadata: Record<string, unknown> | null | undefined): boolean;
/**
 * Se le ha quitado el acceso: el bloqueo sigue en vigor. Una fecha que no se
 * entiende cuenta como bloqueo, para no abrir la puerta por error.
 */
export declare function accesoQuitado(usuario: Pick<UsuarioAuth, "banned_until">, ahora?: Date): boolean;
/**
 * Puede usar la app: lo invitaron (Supabase guarda `invited_at`), ya eligió
 * contraseña y no se le ha quitado el acceso. La marca de alta la puede tocar
 * el propio usuario, pero `invited_at` y el bloqueo no: así una cuenta creada
 * sin invitación nunca entra y una sin acceso tampoco.
 * Mismo criterio que `public.tiene_acceso_app()` en la base de datos.
 */
export declare function tieneAcceso(usuario: Pick<UsuarioAuth, "invited_at" | "user_metadata" | "banned_until">): boolean;
/** Papel guardado por el servidor; cualquier otro valor (o ninguno) es «Equipo». */
export declare function papelDe(usuario: Pick<UsuarioAuth, "app_metadata">): Papel;
export declare function esPapel(valor: unknown): valor is Papel;
/** Puede gestionar usuarios: tiene acceso a la app y el papel Administración. */
export declare function esAdministracion(usuario: Pick<UsuarioAuth, "invited_at" | "user_metadata" | "banned_until" | "app_metadata">): boolean;
/**
 * La app nunca se queda sin nadie de Administración con acceso: antes de quitar
 * el acceso o el papel a `id`, tiene que quedar otra persona que lo sea.
 */
export declare function quedaOtraAdministracion(usuarios: UsuarioAuth[], id: string): boolean;
export declare function estadoUsuario(usuario: UsuarioAuth): EstadoUsuario;
export declare const ETIQUETA_ESTADO: Record<EstadoUsuario, string>;
export declare function aFilaUsuario(usuario: UsuarioAuth): FilaUsuario;
/** Invitados primero (para no olvidarlos), al final los que no tienen acceso; dentro, por correo. */
export declare function ordenarUsuarios(filas: FilaUsuario[]): FilaUsuario[];
export declare function normalizarCorreo(correo: string): string;
export declare function esCorreoValido(correo: string): boolean;
/** Devuelve el error que se enseña bajo el campo, o `null` si la contraseña vale. */
export declare function validarContrasena(contrasena: string, repetida: string): string | null;
/**
 * Traduce los errores de Supabase Auth al iniciar sesión. Nunca dice si un
 * correo existe o no, para no revelar quién tiene acceso.
 */
export declare function mensajeErrorInicioSesion(mensaje: string | undefined | null): string;
/**
 * Traduce los errores de Supabase Auth al guardar una contraseña nueva. Lovable
 * Cloud la rechaza si aparece en listas de contraseñas robadas («weak password»).
 */
export declare function mensajeErrorContrasenaNueva(mensaje: string | undefined | null): string;
/** Solo rutas internas: evita que `?redirect=` mande a otra web. */
export declare function destinoSeguro(redirect: unknown): string;
/** «Hoy, 09:40», «Ayer, 17:12», «21 oct» o «21 oct 2025»; una raya si no hay fecha. */
export declare function fechaCorta(iso: string | null | undefined, ahora?: Date): string;
/** Mensaje único al pedir un enlace nuevo: nunca dice si el correo está dado de alta. */
export declare const MENSAJE_ENLACE_NUEVO = "Si ese correo tiene acceso, te llegar\u00E1 un enlace nuevo.";
/** Espera entre dos envíos de enlace nuevo (por correo y por origen). */
export declare const ESPERA_ENLACE_NUEVO_MS = 60000;
/**
 * Qué correo se manda a quien pide un enlace nuevo. `null` = no se manda nada:
 * sin `invited_at` la cuenta no nació de una invitación y nunca recibe enlace.
 */
export declare function envioEnlaceNuevo(usuario: (Pick<UsuarioAuth, "invited_at"> & {
    email_confirmed_at?: string | null;
}) | undefined): "invitar" | "recuperar" | null;
/**
 * Limitador en memoria: una vez por clave y ventana. `intentar` devuelve true
 * si toca enviar y anota el intento; false si aún no ha pasado la espera.
 */
export declare function crearLimitador(esperaMs: number): {
    intentar(clave: string, ahora?: number): boolean;
};
