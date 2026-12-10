# Agentes de IA de las apps (GRL-998)

Todos los agentes de IA de las apps se crean de la misma forma: con la pieza común `kit-apps-gonzalo/agentes` y
gobernados desde Control Center. Así se hicieron los dos primeros, los de la gestoría de Terrats (GRL-950 a GRL-955).
Nunca se llama a la IA a mano desde una app. Los que ya existen fuera de esta forma (el lector de facturas de CSE) se
pasan cuando toque su fase.

## Cómo funciona

- **El agente trabaja dentro de la app.** Los datos del cliente no salen de su app, y la app sigue funcionando si
  Control Center cae: aplica ella sola el interruptor y los topes con lo último que recibió.
- **Control Center manda.** Desde la vista Agentes, al pulsar un agente se abre su ficha. Desde ella se puede:
  - encenderlo y apagarlo;
  - elegir el modelo (solo los permitidos) y la autonomía (solo las que soporta el código);
  - poner los topes de gasto al día (en créditos de Lovable) y de tiempo;
  - escribir sus instrucciones.

  Cada cambio es una versión nueva, que se guarda en Control Center y se manda a la app con su clave de escritura.
- **Tres capas de texto.**
  - El **tipo** (`TIPOS`, en el kit) dice la forma de trabajar.
  - El **agente** (en el repo de la app) pone su texto base, su formato de salida y sus comprobaciones.
  - Las **instrucciones** (en Control Center, con versiones) van debajo del texto base, nunca en su lugar, y no pueden
    cambiar el formato de la respuesta.
- **Lo que guarda cada uno.**
  - La app guarda la configuración (`agente_config`), el rastro de cada ejecución (`agente_ejecucion`) y lo que se
    decidió con cada propuesta (`agente_decision`).
  - Control Center solo ve cifras: ejecuciones, fallos, paradas, tokens y coste estimado por día.

## Crear un agente nuevo

Receta corta para los agentes de programación: `.claude/skills/agente-nuevo/SKILL.md`.

1. **Si la app aún no tiene agentes, copia la base del molde** («nada por si acaso»: solo cuando llega el primero).
   - Migraciones `plantillas/molde/supabase/migrations/20261209000106_agentes.sql` y
     `20261210000107_agentes_configurar.sql`, cada una con un nombre de archivo propio de la app, con su deshacer
     (`supabase/deshacer/`) y sus pruebas (`supabase/tests/rls_agentes.sql` y `rls_agentes_configurar.sql`). La
     primera añade el campo `agentes` al resumen para Control Center (`agentes_para_control_center`).
   - La función `supabase/functions/agentes-control-center/` (`index.ts` y `manejador.ts`) y su prueba
     `src/test/agentes-control-center.test.ts`. En `supabase/config.toml`, el bloque
     `[functions.agentes-control-center]` con `verify_jwt = false`, como en `config.toml.molde`. Usa el mismo secreto
     `CONTROL_CENTER_WRITE_SECRET` que `escribir-reporte-control-center`. Esto da un uso nuevo a la clave: necesita el
     sí de Gonzalo para cada app.
   - Un archivo de servidor con `crearAgentes({ admin, clavePasarela })`. `admin` es el cliente de servicio y
     `clavePasarela` lee `LOVABLE_API_KEY` en el momento de llamar. Ejemplo: `src/lib/terrats/agente-gestoria.server.ts`
     de Terrats.
2. **Define el agente** en `src/lib/` con `definirAgente`. Si comprueba algo mal, falla al cargar el módulo.
   - `clave`: única en la app, en minúsculas y con guiones; es la misma que su fila de `agente_config`.
   - `tipo`: uno de `TIPOS`. Si hace falta un tipo nuevo, se añade antes al kit con su primer agente.
   - `nombre` y `queHace`: lo que se lee en Control Center.
   - `base`, `herramienta` y `mensaje`: el texto fijo, el formato de la respuesta y cómo se pasan los datos. Los textos
     para el modelo viven en el repo.
   - `validar`: comprueba la respuesta contra listas cerradas y contra la base, y cruza siempre por código, nunca por
     nombre. Si no vale, lanza un error en español.
   - `rastro`: qué se guarda de la entrada y de la salida. Quita aquí los datos personales.
   - `autonomias` y `porDefecto` (modelo, autonomía y tiempo): Control Center solo puede elegir entre las autonomías
     que soporta el código.
   - Ejemplo: `src/lib/terrats/agentes-gestoria.ts` de Terrats, con sus pruebas.
3. **Siembra su fila** en `agente_config` con una migración aditiva (`insert … on conflict (clave) do nothing`):
   - `clave`, `tipo`, `nombre`, `que_hace` y `autonomias`;
   - un modelo de los permitidos en Control Center (tabla `modelos_ia`);
   - la autonomía «propone», salvo sí de Gonzalo;
   - el tope de tiempo, el tope de gasto en millonésimas de crédito (5 créditos al día son `5000000`) y los precios del
     modelo, copiados de `modelos_ia`. Sin precios, el gasto sale «Sin precio» y el tope de gasto no frena.
   - `version` se queda en 0: la primera versión la crea Control Center al primer cambio desde la ficha.
4. **Llámalo solo desde el servidor** con `ejecutar(definición, entrada, { usuarioId, origen })`.
   - El resultado puede ser `ok`, `parada` (apagado o tope), `fallo` o `no_valida`; la pantalla dice cada uno en llano.
   - Lo que hace la persona con la propuesta se apunta con `registrarDecision`. En «actúa solo», lo apunta el propio
     agente.
5. **Publica la app y pide a Lovable que despliegue las funciones** (`deploy_project` no las despliega). El agente
   aparece solo en la vista Agentes de Control Center en cuanto la app manda su resumen.

## Cómo se gobierna desde Control Center

- **Ficha del agente.**
  - Interruptor, modelo y autonomía se aplican al momento, con «Deshacer». Apagar pide confirmación.
  - Los topes y las instrucciones van con su botón «Guardar».
  - Debajo, las versiones, con «Volver a esta» y «Reenviar» si una no llegó a la app. Nada se borra.
- **Modelos.** Solo los de `modelos_ia` con `permitido` y retención cero. Un modelo nuevo se añade con una migración de
  Control Center, con su precio del catálogo de la pasarela de Lovable y la fecha en que se leyó.
- **Avisos en «Pendiente de ti».** Salen y desaparecen solos:
  - agente parado hoy por el tope;
  - tres fallos o más hoy;
  - ajustes que no han llegado a la app;
  - modelo que ya no está permitido.

## Reglas fijas (decisiones de Gonzalo del 9 dic 2026)

- Un agente nunca envía nada a nadie: ni correos, ni avisos, ni respuestas.
- No escribe en la nómina ni en un contrato sin una persona.
- «Actúa solo» únicamente donde lo que hace se puede deshacer y con un tope de gasto.
- Los datos que recibe van marcados como datos, no como órdenes. Su salida se valida antes de usarse.
- El rastro solo lo escribe el servidor (clave de servicio) y nadie lo borra.
- La llamada va por la pasarela de IA de Lovable, con `LOVABLE_API_KEY` solo en el servidor. Sin claves en el repo.
- Solo modelos con retención cero.
- Sin marca visible de «Hecho con IA» en las apps.

## Qué necesita el sí de Gonzalo

- Cada agente nuevo y cada tipo nuevo.
- «Actúa solo» para un agente.
- Un modelo nuevo en la lista de permitidos, su precio y el tope de gasto de partida.
- Usar la clave de escritura de una app para configurar sus agentes, la primera vez en cada app.
- Darle al agente datos reales donde hoy hay datos de ejemplo.
- Leer un buzón de correo o una carpeta del cliente.

## Pendiente

- Ver el trabajo de cada ejecución desde Control Center, leído en vivo de la app (fase 5 del plan de agentes).
- «Probar ahora» una versión antes de activarla.
