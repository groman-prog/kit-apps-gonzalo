// Comentar la propuesta de un agente de IA (GRL-1012): la parte sin pantalla. El comentario va con la decisión que
// apunta la app (registrarDecision, en kit-apps-gonzalo/agentes) y Control Center lo enseña en los casos del agente.

export const MAX_COMENTARIO_PANTALLA = 2000

export const TEXTOS_COMENTAR = {
  boton: "Comentar la propuesta",
  cambiar: "Cambiar el comentario",
  titulo: "Comentar la propuesta de la IA",
  tituloPedir: "¿Qué estaba mal en la propuesta?",
  ayudaPedir:
    "Si puedes, cuéntalo: así la IA acierta la próxima vez. Sin nombres de personas. Puedes cerrar sin escribir.",
  cerrarPedir: "Ahora no",
  etiqueta: "Comentario",
  ayuda: "Qué ha fallado o qué debería tener en cuenta la próxima vez. Sin nombres de personas.",
  guardar: "Guardar comentario",
  quitar: "Quitar comentario",
  cancelar: "Cancelar",
  guardado: "Comentario:",
} as const

/**
 * Si hay que abrir solo el recuadro (GRL-1089): cuando la persona acaba de corregir o rechazar la propuesta
 * (`pedir` pasa a verdadero) y aún no hay comentario. No obliga: se puede cerrar sin escribir.
 */
export function abrirAlPedir(antes: boolean, ahora: boolean, comentario: string): boolean {
  return !antes && ahora && limpiarComentario(comentario) === ""
}

/** El comentario tal como se guarda: sin espacios en los bordes; vacío es «sin comentario». */
export function limpiarComentario(texto: string): string {
  return texto.trim()
}

/** El error que se enseña bajo el campo, o null si se puede guardar. */
export function errorComentario(texto: string): string | null {
  const n = limpiarComentario(texto).length
  return n > MAX_COMENTARIO_PANTALLA
    ? `Escribe como mucho ${MAX_COMENTARIO_PANTALLA} caracteres (llevas ${n}).`
    : null
}

/** El comentario en una línea, para enseñarlo junto al botón. */
export function resumenComentario(texto: string, largo = 80): string {
  const linea = limpiarComentario(texto).replace(/\s+/g, " ")
  return linea.length > largo ? `${linea.slice(0, largo - 1).trimEnd()}…` : linea
}
