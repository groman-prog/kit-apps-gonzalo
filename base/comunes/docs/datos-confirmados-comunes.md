# Datos confirmados comunes

Lo que ya sabemos seguro y vale para todas las apps. Es igual en todas: viene del kit (`base/comunes.json`) y no se cambia en una sola app. Lo propio de cada app está en su `docs/datos-confirmados.md`.

## Cómo se usa

1. **Al empezar** una tarea, lee este archivo y el `docs/datos-confirmados.md` de la app.
2. **Al acabar**, actualiza en la misma PR el `docs/datos-confirmados.md` de la app: apunta lo nuevo que hayas comprobado y tacha lo que ya no se cumpla. Lo que valga para todas las apps se propone en el kit, no en la app.
3. **Regla de las tres veces:** solo se apunta algo cuando se ha comprobado tres veces, en tres tareas o ejecuciones distintas. Una vez o dos no es un dato confirmado: ponlo en «Lo que me costó:» de tu PR y espera a repetirlo.
4. **Cada línea lleva fecha** (día, mes y año de la última vez que se comprobó) y, si hace falta, cómo se comprobó. Si algo deja de cumplirse, no lo borres: táchalo con `~~…~~` y la fecha en que dejó de ser cierto.
5. Solo hechos comprobados y breves. Nada de opiniones, decisiones (esas van en `docs/decisiones.md`) ni secretos, claves o contraseñas.
6. Una línea por dato, en español de España. Si el archivo de la app pasa de unas 60 líneas, resume antes de añadir.

## Entorno y rarezas comunes

- `rg` puede no estar instalado en el entorno de Claude Code: usa `git grep -n` o `grep -rn`. Un test o un guion que busque texto no puede depender de `rg`. (17 nov 2026, visto en varias tareas de Terrats y Core Arrebola)
- El primer arranque del servidor de desarrollo o de pruebas puede tardar más de 2 minutos: espera hasta 4 o reintenta una vez. (2 nov 2026, repaso de «Lo que me costó»)
- Si la página hace scroll dentro de un contenedor, la captura de página completa sale cortada: usa un viewport alto o captura el contenedor. (2 nov 2026, repaso de «Lo que me costó»)
- En el entorno de nube de Claude, el Playwright de las apps y del kit pide una versión de Chromium que no está instalada: se pasa con una configuración local, sin subirla, que lanza `/opt/pw-browsers/chromium`. (5 dic 2026, comprobado en el kit y en Terrats)
- Si `bun install` da 403 al bajar `kit-apps-gonzalo`, es que el repositorio del kit no está conectado a la sesión: conéctalo (`add_repo` con `groman-prog/kit-apps-gonzalo`) y repite. No copies el kit a mano en `node_modules` ni toques `bun.lock`. (18 dic 2026, visto en seis PR de Terrats, CSE, Core Arrebola y Control Center entre el 11 y el 14 dic)
- El entorno del agente no tiene cuenta de prueba (`COMPROBAR_EMAIL` y `COMPROBAR_PASSWORD`): las pantallas con sesión se ven con la sesión de mentira de la receta `capturas-de-pantalla`; lo que quede sin ver se dice en «## Prueba». (13 dic 2026, receta del kit)
- Si el lint de `main` ya falla (hoy, por formato, en CSE y Control Center), pasa solo el de tus archivos con `bash ../kit-apps-gonzalo/scripts/lint-cambiado.sh` desde la carpeta de la app (el kit clonado al lado) y di en «## Prueba» que el de `main` ya fallaba. (18 dic 2026, visto en cinco PR de CSE, Core Arrebola y Control Center)
- Si no puedes ejecutar `tsc` aparte, no insistas: dilo en «## Prueba»; la CI pasa los tipos. (26 oct 2026, repaso de «Lo que me costó»)
- Las apps son TanStack Start: no hay `index.html`; el `<head>` (título, metas e iconos) está en `src/routes/__root.tsx`. (10 nov 2026, comprobado en las apps)
- (Solo con base de datos) Antes de escribir, lee en `supabase/migrations/` las políticas y los disparadores de la tabla: un `update` o un `delete` sin política que lo permita no da error, cambia cero filas. (26 oct 2026, repaso de «Lo que me costó»)
- (Solo con base de datos) `src/integrations/supabase/types.ts` lo genera Lovable: no lo edites; tipa la consulta a mano y dilo en la PR. (26 oct 2026, repaso de «Lo que me costó»)
- Los archivos de `.github/workflows/` no se pueden subir desde el entorno de Claude ni desde los agentes de GitHub: los pega Gonzalo. (13 dic 2026, consta en la Base)
