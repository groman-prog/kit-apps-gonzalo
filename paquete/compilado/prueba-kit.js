import { jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Pieza de prueba del paquete (GRL-825). Sirve para comprobar que una app usa el kit como
 * dependencia, sin copiar su código, y que Lovable la compila y la muestra bien.
 */
export const VERSION_PAQUETE = "0.12.0";
export function PruebaKit() {
    return (_jsxs("p", { "data-kit": "prueba", className: "text-sm text-muted-foreground", children: ["Pieza del kit, versi\u00F3n ", VERSION_PAQUETE, "."] }));
}
