/*
 * Entrar y usuarios (ficha «Entrar y usuarios», GRL-834; molde, GRL-931). La lógica está en el kit;
 * aquí solo va lo propio de esta app: la dirección a la que vuelven los enlaces de los correos.
 */
import { urlActivar } from "kit-apps-gonzalo/acceso";

import { APP } from "@/lib/app";

export * from "kit-apps-gonzalo/acceso";

/** Pantalla «Elige tu contraseña» a la que llevan los correos. Nunca la dirección del navegador. */
export const URL_ACTIVAR = urlActivar(APP.urlPublicada);
