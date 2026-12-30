# Agentes de IA de las apps (GRL-998 y GRL-1012)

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
  - El resumen para Control Center lleva cifras: ejecuciones, fallos, paradas, tokens, coste estimado y cómo salieron
    las propuestas, por día y por versión. El detalle de cada caso lo lee Control Center en vivo de la app, sin
    guardarlo (sí de Gonzalo del 12 dic 2026, que cambia el «solo cifras» del 9 dic).

## Crear un agente nuevo

Receta corta para los agentes de programación: `.claude/skills/agente-nuevo/SKILL.md`.

0. **Rellena con Gonzalo la ficha de alta** (`plantillas/agente-nuevo/ficha-de-alta.md`) antes de programar: qué
   hace, qué es un acierto, dónde vive, qué se puede corregir, modelo, autonomía y topes, la prueba antes de
   encenderlo y los síes. Va en la tarea de Linear.
1. **Si la app aún no tiene agentes, copia la base del molde** («nada por si acaso»: solo cuando llega el primero).
   - Migraciones `plantillas/molde/supabase/migrations/20261209000106_agentes.sql`,
     `20261210000107_agentes_configurar.sql` y `20261212000109_agentes_exito.sql`, cada una con un nombre de archivo
     propio de la app, con su deshacer (`supabase/deshacer/`) y sus pruebas (`supabase/tests/rls_agentes.sql`,
     `rls_agentes_configurar.sql` y `rls_agentes_exito.sql`). La primera añade el campo `agentes` al resumen para
     Control Center (`agentes_para_control_center`); la tercera, las cifras de éxito y los casos.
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
     para el modelo viven en el repo. Para que lea un PDF o una imagen, `mensaje` devuelve partes con `parteTexto` y
     `parteArchivo` (GRL-1021).
   - `validar`: comprueba la respuesta contra listas cerradas y contra la base, y cruza siempre por código, nunca por
     nombre. Si no vale, lanza un error en español.
   - `rastro`: qué se guarda de la entrada y de la salida. Quita aquí los datos personales.
   - `exito`: qué es un acierto (`queEsUnAcierto`) y qué campos de la propuesta puede corregir una persona
     (`campos`), sacados de la ficha de alta. Sin él, falla al cargar.
   - `autonomias` y `porDefecto` (modelo, autonomía y tiempo): Control Center solo puede elegir entre las autonomías
     que soporta el código.
   - Ejemplo: `src/lib/terrats/agentes-gestoria.ts` de Terrats, con sus pruebas.
3. **Siembra su fila** en `agente_config` con una migración aditiva (`insert … on conflict (clave) do nothing`):
   - `clave`, `tipo`, `nombre`, `que_hace`, `que_es_acierto` (el mismo texto que `exito.queEsUnAcierto`) y
     `autonomias`;
   - un modelo de los permitidos en Control Center (tabla `modelos_ia`);
   - la autonomía «propone», salvo sí de Gonzalo;
   - el tope de tiempo, el tope de gasto en millonésimas de crédito (5 créditos al día son `5000000`) y los precios del
     modelo, copiados de `modelos_ia`. Sin precios, el gasto sale «Sin precio» y el tope de gasto no frena.
   - `version` se queda en 0: la primera versión la crea Control Center al primer cambio desde la ficha.
4. **Llámalo solo desde el servidor** con `ejecutar(definición, entrada, { usuarioId, origen })`.
   - El resultado puede ser `ok`, `parada` (apagado o tope), `fallo` o `no_valida`; la pantalla dice cada uno en llano.
   - Lo que hace la persona con la propuesta se apunta con `registrarDecision`, con su medida (ver «Medir el éxito»).
     En «actúa solo», lo apunta el propio agente.
5. **Publica la app y pide a Lovable que despliegue las funciones** (`deploy_project` no las despliega). El agente
   aparece solo en la vista Agentes de Control Center en cuanto la app manda su resumen.

## Medir el éxito y recoger opiniones (GRL-1012)

Cada agente mide cómo salen sus propuestas desde el primer día. Es lo que lee después el aprendizaje de los lunes
(`docs/aprendizaje-de-los-lunes.md`, GRL-1091): una tarea de Claude que junta los fallos que se repiten y los deja
como asuntos en la ficha del agente en Control Center, para repasarlos con Gonzalo.

- **En la pantalla donde se revisa** va el botón común «Comentar la propuesta»: `ComentarPropuesta` de
  `kit-apps-gonzalo/agentes-pantalla`. Es controlado: la app guarda el texto y lo manda con la decisión. Pide «sin
  nombres de personas».
- **Cada decisión lleva su medida**: `registrarDecision(id, decision, quien, medida)` con
  - `resultado`: `acierto` (se usó tal cual), `corregida` (con cambios) o `rechazada` (no se usó);
    `compararPropuesta(propuesto, final, exito.campos)` lo calcula campo a campo;
  - `camposCorregidos`: qué cambió la persona;
  - `aciertos` y `total`, si la propuesta tiene varias filas (por ejemplo, 48 de 50 bien);
  - `comentario`, hasta 2.000 caracteres;
  - `valorFinal` (GRL-1089): cómo dejó la persona los campos que corrigió (`{ campo: valor }`), sin datos
    personales; `compararPropuesta` lo da hecho;
  - `etapa`: `revision` por defecto, o `despues` para lo que confirman más tarde los datos de la app.
- **Quién corrigió**: `registrarDecision` guarda la persona que decide (`quien`). Los casos para Control Center traen
  su correo en `corregido_por` (sí de Gonzalo del 17 dic 2026); el resumen, que leen los bots, no.
- **Pedir el porqué** (GRL-1089): `ComentarPropuesta` con `pedir` a verdadero en cuanto la persona corrige o rechaza.
  Si aún no hay comentario, el recuadro se abre solo y pregunta «¿Qué estaba mal en la propuesta?». No obliga: se
  cierra con «Ahora no».
- **Lo que manda la app**: el resumen añade a cada agente `que_es_acierto`, por día las decisiones, aciertos,
  corregidas, rechazadas y filas bien de cada total, por versión lo mismo (90 días), los campos más corregidos y el
  número de comentarios (35 días). Sin el texto de los comentarios: el resumen también lo leen los bots.
- **La migración del molde** `…_agentes_aprendizaje.sql` añade `agente_decision.valor_final` y estos dos campos a los
  casos.
- **Los casos**: la puerta `agentes-control-center` tiene la acción `casos` (`{ accion: "casos", clave, filtro,
  limite }`; filtro `todas`, `aciertos`, `corregidas`, `rechazadas` o `fallos`; como mucho 50). Devuelve cada caso
  con su entrada y salida (lo que guarda el `rastro`, ya sin datos de personas), sus decisiones y sus comentarios.
  Solo lee.

## Ver qué hace y cuánto consume (GRL-1013)

Vale para cualquier agente hecho con esta receta, sin código propio en Control Center.

- **Lo que manda la app**: cada día del resumen lleva, además de ejecuciones, fallos, paradas, tokens y gasto,
  - `duracion_media_ms` y `duracion_max_ms`: cuánto tardó, sin las paradas por tope (no llegan a llamar a la IA);
  - `por_persona`, `por_tarea` y `por_prueba`: quién lanzó las ejecuciones (`origen` de `agente_ejecucion`).
  Lo pone la migración del molde `…_agentes_consumo.sql`. Solo cifras: leerlas no gasta IA.
- **Lo que enseña Control Center**: el bloque «Actividad y consumo», el primero de la ficha:
  - hoy: ejecuciones, fallos, paradas y gasto frente al tope;
  - el mes: gasto, ejecuciones y gasto medio por ejecución;
  - 35 días: tokens y quién las lanza; tiempo medio y máximo de 7 días;
  - dos gráficas de 35 días (ejecuciones por día y gasto por día, con el tope), con su tabla «Ver los datos».
  Los casos dicen además quién lanzó cada uno, cuánto tardó y cuánto costó.
- **Actualizar**: botón «Actualizar» en la vista Agentes y en la ficha. Mientras están abiertas y la pestaña se ve,
  se actualizan solas cada 10 minutos.
- El gasto es **estimado** (tokens por el precio de `modelos_ia`), no lo que cobra Lovable.

## Cómo se gobierna desde Control Center

- **Ficha del agente.**
  - Interruptor, modelo y autonomía se aplican al momento, con «Deshacer». Apagar pide confirmación.
  - Los topes y las instrucciones van con su botón «Guardar».
  - Debajo, las versiones, con «Volver a esta» y «Reenviar» si una no llegó a la app. Nada se borra.
- **Modelos.** Solo los de `modelos_ia` con `permitido` y retención cero. Un modelo nuevo se añade con una migración de
  Control Center, con su precio del catálogo de la pasarela de Lovable y la fecha en que se leyó.
- **«Claude, en pruebas».** Un agente puede ser Claude trabajando desde el proyecto de la app, sin la IA de Lovable:
  `tipo` `claude_en_pruebas` y `modelo` `claude-proyecto`, solo «propone» y sin topes ni precios. No pasa por
  `crearAgente`; la puerta `agentes-control-center` acepta sus ajustes (GRL-1189 y GRL-1192).
- **Éxito y casos.** La ficha enseña qué es un acierto, la tasa por semana y por versión, los campos más corregidos,
  los comentarios y el coste por acierto, y la lista de casos con su detalle, leída de la app.
- **Avisos en «Pendiente de ti».** Salen y desaparecen solos:
  - agente parado hoy por el tope;
  - tres fallos o más hoy;
  - ajustes que no han llegado a la app;
  - modelo que ya no está permitido;
  - la tasa de acierto de la última semana cae más de 15 puntos frente a la anterior (con 10 decisiones o más).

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

- «Probar con casos pasados»: repetir los últimos casos resueltos con unas instrucciones candidatas antes de
  activarlas (tope de 2 créditos por prueba, sí de Gonzalo del 12 dic 2026).
- La receta `mejorar-agente`, para la sesión con Gonzalo que arregla un asunto (instrucciones nuevas y su prueba).
