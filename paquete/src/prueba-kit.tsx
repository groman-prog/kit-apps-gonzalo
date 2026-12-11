/**
 * Pieza de prueba del paquete (GRL-825). Sirve para comprobar que una app usa el kit como
 * dependencia, sin copiar su código, y que Lovable la compila y la muestra bien.
 */
export const VERSION_PAQUETE = "0.12.0"

export function PruebaKit() {
  return (
    <p data-kit="prueba" className="text-sm text-muted-foreground">
      Pieza del kit, versión {VERSION_PAQUETE}.
    </p>
  )
}
