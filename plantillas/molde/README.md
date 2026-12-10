# Molde de apps de Gonzalo (GRL-931)

App vacía con todo lo común ya puesto: entrar y usuarios (ficha «Entrar y usuarios»), «Reportar un problema», el menú,
los avisos de fallos, la conexión con Control Center, la guía de diseño, las reglas de los agentes, las recetas de
Claude y el guion de comprobación con la sesión de mentira. Sale de CSE, sin nada propio de CSE.

Vive aquí, en el kit (`plantillas/molde/`), para poder probarlo con `bash scripts/probar-molde.sh`. En Lovable hay un
proyecto «Molde de apps» con este mismo código: las apps nuevas nacen de él.

## Lo que solo puede hacer Gonzalo

1. Decir el nombre de la app y para qué cliente es.
2. En Lovable, conectar el proyecto nuevo con GitHub (un clic: «Conectar con GitHub», cuenta groman-prog).
3. Decir sí a las dos claves de la app con Control Center: la de lectura (para el panel) y la de escritura (para
   contestar reportes).
4. Decir a quién invito primero (normalmente a él mismo, como Administración).
5. Solo la primera vez, en el molde: pegar los ficheros de control (`.github/workflows/`). Después vienen solos en cada
   app nueva.

## Lo que hace Claude (receta de un paso: «crea la app NOMBRE para CLIENTE»)

1. Crea el proyecto en Lovable copiando el molde (`remix_project`, con el nombre de la app) y espera a que Gonzalo lo
   conecte con GitHub. Añade el repositorio a la sesión.
2. Cambia lo propio en `src/lib/app.ts` (nombre, dirección publicada y datos que no se escriben en un reporte), el
   título de `src/routes/__root.tsx`, la clave del resumen en `supabase/migrations/20261209000101_base_comun_reportes.sql`
   (`'clave', 'clave-de-la-app'`, antes de aplicarla), `AGENTS.md` (las partes
   «PENDIENTE»), `docs/CONTEXTO.md` y `docs/datos-confirmados.md`. Pone el kit en la última versión. PR, CI en verde y
   fusión.
3. Activa Lovable Cloud y aplica las migraciones de `supabase/migrations/` en orden (son de la caja común, sin datos
   previos que copiar). Comprueba leyendo que están las tablas y funciones. Añade a `supabase/config.toml` (lo crea
   Lovable) el bloque de `supabase/config.toml.molde`, y pide a Lovable que ponga la dirección publicada en las
   direcciones permitidas de Auth y que cierre el registro público (solo se entra por invitación).
4. Con el sí de Gonzalo, crea las claves de Control Center: la de lectura se fija con `fijar_clave_control_center`
   (solo su huella queda en la app) y va cifrada al Vault de Control Center; la de escritura es el secreto
   `CONTROL_CENTER_WRITE_SECRET` de la app.
5. Da de alta la app en Control Center: una línea en `aplicaciones` (cliente, nombre, URL de Supabase, repositorio,
   dirección publicada y del editor, ids de Vault). Ver `customer-hub/docs/aplicaciones.md`.
6. Publica con el conector de Lovable, comprueba solo leyendo (200, `data-commit-sha`) e invita a la primera persona.
7. Comprueba que las seis luces de «Estado de las apps» están en verde y se lo dice a Gonzalo en dos frases.

## Qué no se cambia en una app nueva

Lo que copia el kit (`base/comunes.json`) y el bloque BASE de `AGENTS.md`: se cambian en el kit y llegan a todas.
Entrar y usuarios, «Reportar un problema» y el menú se pueden ampliar en la app, pero si el cambio vale para todas,
va primero a la caja común.
