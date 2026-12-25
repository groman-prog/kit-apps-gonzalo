---
name: capturas-de-pantalla
description: Receta para recorrer y fotografiar las pantallas de una app de Gonzalo (también las de dentro, con sesión) a 390 y 1440 de ancho con datos inventados, sin cuenta de prueba. Úsala cuando un cambio es visible y la PR necesita capturas.
---

# Capturas con sesión de mentira (receta común de las apps, GRL-929)

1. **Arrancar el servidor.** `bun run dev -- --host 127.0.0.1 --port <puerto> --strictPort`.
   - Este entorno no tiene IPv6.
   - La primera vez puede tardar hasta 4 minutos. Arráncalo aparte y espera a que dé 200 antes de lanzar Playwright.
2. **Navegador.** Si el Playwright del proyecto no encuentra su Chromium, lanza con `executablePath: "/opt/pw-browsers/chromium"` en una configuración local que no se sube.
   - Vale igual para `npm run comprobar` y `bun run e2e`: no busques otra salida.
   - La configuración local va **dentro** de la carpeta de la app (fuera rompe su `webServer`), por ejemplo `playwright.entorno.local.ts`, y se esconde de git solo en tu copia: `echo playwright.entorno.local.ts >> .git/info/exclude`.
   - Dentro: importa la configuración de la app, cambia `use.launchOptions.executablePath` y pon el `webServer` en `--host 127.0.0.1`. Lánzala con `bunx playwright test --config playwright.entorno.local.ts <spec>`.
3. **Entrar sin cuenta.** Usa `entrarConSesionDeMentira(page, { tablas, rpc })` de `kit-apps-gonzalo/e2e`, antes del primer `page.goto`.
   - **Roles:** con las filas inventadas que lea la app; por ejemplo, `user_roles` con el id de `USUARIO_DE_MENTIRA`. Mira en `src/lib/sesion*` de dónde lee los roles.
   - **Datos:** solo inventados, nunca de producción. Huéspedes, trabajadores, limpiadoras y propietarios, con nombres inventados.
   - **Filtros que no imita como la base:** los de una tabla relacionada (`tabla.columna`) no filtran, y un valor entre comillas dentro de `.or(…)` no encuentra ninguna fila. Escribe el filtro sin comillas si el valor no lleva comas ni paréntesis. Si la pantalla depende de un filtro de tabla relacionada, comprueba la consulta en la base desechable o dilo en «## Prueba».
   - **Escrituras:** el `registro` que devuelve dice qué ha intentado escribir la app.
   - **Funciones de servidor:** la sesión de mentira no las cubre. Contéstalas en la misma prueba con `page.route("**/_serverFn/**", …)` y un JSON con los datos inventados; no montes una página o una ruta temporal. El formato de la respuesta que ya funcionó está en terrats PR 175 y cse-singular-stays PR 121 (`{ result }`, con `context` si la app lo pide): cópialo de ahí, no lo adivines. Lo que aun así quede sin ver, dilo en «## Prueba».
   - **`rpcPorDefecto` contesta lo mismo a todas las funciones**, también a `es_superadmin`, `es_admin` o `tiene_rol`. Para ver la pantalla de un rol que no es administrador, contesta esas funciones a mano en `rpc`.
4. **Fotos.** `capturar(page, "<pantalla>", { carpeta })` hace `<pantalla>-390.png` y `<pantalla>-1440.png`.
   - Si la página hace scroll dentro de un contenedor, pasa un `alto` mayor.
   - Las que veas solo tú, a escala 1. Las que verá una persona, a escala 2.
5. **Mirar las fotos antes de subirlas.** Que no salgan datos reales, ni avisos de error, ni la pantalla vacía cuando no debería.
   - **Además de la foto, usa lo nuevo** en la misma prueba, a 390 y a 1440: abre la ventana o el desplegable, pulsa sus botones con un clic normal (`click()`, sin `force: true` ni `dispatchEvent`, que se saltan lo que esté tapado) y comprueba qué pasa después.
   - **Un aviso nuevo se tiene que ver sin abrir ni desplazar nada:** compruébalo con `toBeInViewport()`.
6. **Nunca** importes `kit-apps-gonzalo/e2e` desde `src/`: «Sigue la Base» lo pone en rojo.
