export const ANCHOS_DE_CAPTURA = [390, 1440];
/** Hace las fotos y devuelve las rutas: <carpeta>/<nombre>-390.png y <carpeta>/<nombre>-1440.png. */
export async function capturar(page, nombre, opciones = {}) {
    const carpeta = (opciones.carpeta ?? "capturas").replace(/\/$/, "");
    const rutas = [];
    for (const ancho of opciones.anchos ?? ANCHOS_DE_CAPTURA) {
        await page.setViewportSize({ width: ancho, height: opciones.alto ?? (ancho < 600 ? 844 : 900) });
        if (opciones.antes)
            await opciones.antes(page);
        const ruta = `${carpeta}/${nombre}-${ancho}.png`;
        await page.screenshot({ path: ruta, fullPage: true });
        rutas.push(ruta);
    }
    return rutas;
}
