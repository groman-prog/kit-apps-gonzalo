/**
 * Protecciones básicas que la app envía al navegador en cada respuesta (GRL-822).
 * Son las mismas en las cuatro apps; si cambias una, cámbiala en todas.
 *
 * - Ninguna otra web puede mostrar la app dentro de un marco, salvo el editor de Lovable
 *   (lovable.dev y gptengineer.app, los mismos orígenes que acepta la vista previa de Lovable).
 * - El navegador no adivina el tipo de los archivos ni manda la dirección completa a otras webs.
 * - Micrófono, pagos y USB, apagados. La ubicación solo la puede pedir la propia app
 *   (el fichaje de Terrats la usa). La cámara no se toca: las fotos se suben con el selector de archivos.
 * - Los buscadores no la indexan (también lo dicen la meta «robots» y public/robots.txt).
 *
 * Si el alojamiento ya trae una de estas cabeceras, se respeta la suya.
 */
export const CABECERAS_SEGURIDAD = Object.freeze({
  "Content-Security-Policy":
    "frame-ancestors 'self' https://lovable.dev https://*.lovable.dev https://gptengineer.app https://*.gptengineer.app",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(self), microphone=(), payment=(), usb=(), browsing-topics=()",
  "X-Robots-Tag": "noindex, nofollow",
} as const);

/** Añade las cabeceras que falten. Si la respuesta no deja cambiarlas, devuelve una copia con ellas. */
export function aplicarCabecerasSeguridad(response: Response): Response {
  const faltan = Object.entries(CABECERAS_SEGURIDAD).filter(
    ([nombre]) => !response.headers.has(nombre),
  );
  if (faltan.length === 0) return response;
  try {
    for (const [nombre, valor] of faltan) response.headers.set(nombre, valor);
    return response;
  } catch {
    // Cabeceras inmutables (por ejemplo, una respuesta que viene de fetch): se copia la respuesta.
    const headers = new Headers(response.headers);
    for (const [nombre, valor] of faltan) headers.set(nombre, valor);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
}
