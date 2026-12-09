/*
 * Lo propio de cada app nueva (molde, GRL-931). Al dar de alta la app, se cambia aquí y en
 * `src/routes/__root.tsx` (título) y nada más: el resto del molde lo lee de este archivo.
 */
export const APP = {
  /** Nombre que se ve en la cabecera, el título de la pestaña y los correos. */
  nombre: "Nombre de la app",
  /**
   * Dirección publicada. Los enlaces de los correos (invitación y elegir contraseña) vuelven siempre
   * aquí. Hay que añadirla también en Lovable Cloud, en las direcciones permitidas de Auth.
   */
  urlPublicada: "https://nombre-de-la-app.lovable.app",
  /** Lo que no se debe escribir en un reporte, además de contraseñas: «datos de huéspedes», «nóminas»… */
  datosPrivados: "datos de otras personas",
} as const;

/** Título de la pestaña de una pantalla: «Reportes, Nombre de la app». */
export function tituloPestana(pantalla?: string): string {
  return pantalla ? `${pantalla}, ${APP.nombre}` : APP.nombre;
}
