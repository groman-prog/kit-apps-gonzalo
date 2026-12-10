# Copias diarias de las apps (GRL-832)

Cada noche, cada app guarda una copia cifrada de su base y de sus archivos en Scaleway (fuera de Lovable). La
lógica es común: `import { … } from "kit-apps-gonzalo/copias"`. La primera app que la usó fue Terrats.

## Cómo funciona

- **Cifrada.** La app solo tiene la llave pública de Gonzalo: puede cerrar la copia, no abrirla. La llave privada
  está solo en el gestor de contraseñas de Gonzalo. Las columnas con nombre de secreto se quitan, y si el valor de
  una clave aparece en lo que se va a subir, la copia se para.
- **Dónde.** Contenedor `gonzalo-copias-apps-k7m2qx` de Scaleway (París), con retención de 30 días que nadie puede
  borrar ni acortar. Rutas `diarias/<app>/<fecha>/`, `mensuales/<app>/<AAAA-MM>/` (el día 1) y `archivos/<app>/`
  (cada archivo una sola vez, por su huella).
- **Una llamada, la copia entera.** Cada app tiene su propia tarea programada en la base
  (`plantillas/copias/tarea-propia.sql`), que espera la respuesta hasta 4 minutos. La copia tarda menos de uno.
  Antes se usaba la herramienta de tareas programadas de Lovable, pero solo espera 5 segundos y, al cortar, el
  servidor deja de trabajar (pasó la noche del 10 dic 2026). Como red, lo hecho se apunta en la tabla
  `copias_progreso`: si una llamada se corta a mitad, la siguiente sigue donde se quedó. El manifiesto y la fila
  de `copias_registro` se escriben solo al final. Esa fila es la que mira la luz «Copias» de Control Center.
- **La clave de la tarea.** Se crea al azar dentro de la base y vive solo en su caja fuerte (Vault). Nadie la ve:
  la tarea la lee al llamar y la ruta la comprueba con `copia_token_valido` (`autenticarConToken` del kit). No
  depende de la clave de tareas de Lovable, que Lovable cambia cada cierto tiempo.
- **Reintentos con espera creciente** (Gonzalo, 10 dic 2026). Si una llamada falla, la siguiente espera 5
  minutos; si vuelve a fallar, 10; luego 20 y luego 40. Tras cuatro fallos seguidos no se insiste más esa noche.
  Una llamada que sale bien pone la cuenta a cero.
- **Cuándo.** La tarea llama cada 5 minutos de 01:00 a 04:55 UTC (`CRON_COPIA`, de 2:00 a 5:55 en España en
  invierno): es el reloj de los reintentos. Cuando la copia del día está completa, las llamadas siguientes
  responden `{"ok":true,"ya_hecha":true}` y no hacen nada.
- **Si no sale.** Si por la mañana no hay fila de hoy en `copias_registro`, o la hay con archivos fallidos, la
  revisión de cada hora avisa a Gonzalo.

## Qué pone cada app

1. Tres tablas solo para el servidor (`copias_archivo`, `copias_registro` y `copias_progreso`), con RLS y sin
   permisos para `anon` ni `authenticated`. Terrats tiene las suyas en
   `supabase/migrations/20261209150000_grl832_copias_registro.sql` y `…_copias_progreso.sql`.
2. `src/lib/copias/copia.server.ts`: la conexión real (`Fuente`, `Registro`, `Progreso`, almacén y llave), con su
   nombre corto (`app`).
3. La ruta `src/routes/api/public/copia-diaria.ts` con `manejarCopiaDiaria` y `autenticarConToken` (que llama a
   `copia_token_valido` con la conexión de servidor).
4. Los secretos `SCALEWAY_ACCESS_KEY`, `SCALEWAY_SECRET_KEY` y `COPIAS_LLAVE_PUBLICA` en Lovable. Crearlos o darles
   un uso nuevo necesita el sí de Gonzalo.
5. La tarea programada propia: una migración con `plantillas/copias/tarea-propia.sql`, cambiando `URL_PUBLICADA`.
   Crea la clave en la caja fuerte (necesita el sí de Gonzalo), las dos funciones y la tarea `copia-diaria-propia`.
   No se usa la herramienta de tareas de Lovable.

## Pendiente

- Las herramientas de Windows para crear la llave y abrir una copia (`crear-llave.cmd` y `abrir-copia.cmd`) siguen
  en Terrats (`herramientas/copias/`). Pasan al kit cuando Gonzalo decida si las otras apps usan la misma llave o
  una cada una.
- El molde de apps nuevas aún no trae las tablas ni la ruta: se añaden cuando la primera app nueva necesite copias.
