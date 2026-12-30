<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

Antes de actuar, lee docs/CONTEXTO.md.

<!-- BASE:BEGIN v4. Igual en todas las apps. No se cambia en una sola: se cambia en todas a la vez. -->
## Base común

### El encargo
- Llega en un issue de GitHub o en una tarea de Linear con código GRL. Sin código o sin entenderlo, para y pregunta. Si choca con una decisión o una norma, para y pregunta en la PR.
- Lo que no está en el encargo, en docs/decisiones.md ni en este archivo no se construye. Si falta algo, haz el resto y escribe «Falta:» en la PR.
- Antes de empezar, lee docs/estandar-construccion.md (hacer solo lo pedido manda sobre todo lo demás), docs/datos-confirmados-comunes.md, docs/decisiones.md, la guía de diseño y docs/datos-confirmados.md si existen. Al acabar, actualiza docs/datos-confirmados.md en la misma PR: solo lo propio de la app comprobado tres veces, con la fecha en cada línea; lo que vale para todas las apps va al kit. Si no existe, no lo crees.
- Las reglas están solo aquí y en lo común del kit (base/comunes.json: guía, estándar, datos comunes, recetas y workflows de los agentes). Los workflows de los agentes no llevan reglas: remiten a este archivo. Lo común se cambia en el kit, nunca en una sola app.

### Rama y PR
- Rama con el prefijo del agente (claude/, codex/, cursor/) o la que te dé el entorno. Antes, mira si ya hay una PR para ese código GRL.
- Parte de main al día y con el historial completo (git fetch --unshallow si el clon es superficial). Nunca push a main, ni --force, ni rebase, amend o squash de lo ya subido: main se sincroniza con Lovable. Si main avanza, tráelo con un merge. (Lovi puede subir a main solo documentación.)
- Trabajo en tandas por pantalla: lo que toca la misma pantalla va en una sola PR.
- PR en borrador, con el código GRL en el título y sin mencionar a nadie.
- Descripción, en este orden: «Fixes GRL-…», «Closes #N» si hay issue, «Toca zona delicada: …» si aplica, «Revisión: …», ## Ficha, ## Prueba, ## Revisión automática y «Lo que me costó:» (nunca vacía; si nada, «nada»).
- «Revisión: solo autorrevisión» si es de nivel 0 (textos, estilos, documentos o lo que no se ve) y no toca dinero, el fichaje, el acceso ni la base. Si no, «Revisión: ciclo completo de Claude».
- Sube pronto y tras cada paso importante. Nunca termines sin rama ni PR: si no da tiempo, PR en borrador con lo que haya y «Falta:».
- Todo en español de España: commits, PR, comentarios, documentos e interfaz.
- La «regla 7» es el protocolo del flujo de apps: ## Prueba, ## Revisión automática, «Lo que me costó» y zonas delicadas.

### Pruebas
- Mientras trabajas, solo las pruebas de lo que tocas (bunx vitest run ruta). Al final, una vez: bun run test, bun run build, bun run lint y npm run comprobar si existe. Nunca bun test suelto.
- Si cambia algo visible, capturas a 390 y 1440 de ancho con datos inventados. Si la página hace scroll dentro de un contenedor, usa un viewport alto.
- Revisión automática: segunda pasada sobre git diff origin/main...HEAD contra este archivo, la guía de diseño y el encargo.
- Si eres Claude, deja además en la PR un comentario «Autorrevisión de Claude: …» con lo que has comprobado.
- Lo que no puedas ejecutar (tsc, e2e, pantallas con sesión) dilo en ## Prueba y no lo busques más. El primer arranque del servidor puede tardar hasta 4 minutos.
- Si el lint ya fallaba en main, dilo en ## Prueba y no lo arregles en esa PR.

### Código
- Lógica en src/lib como funciones puras con test. Los componentes solo la usan.
- Hooks antes de cualquier return temprano.
- Sin alert, confirm ni prompt: AlertDialog o Dialog. Avisos emergentes solo para errores o para lo que no se ve.
- Fechas: ISO en la base. En pantalla, cortas y en español (date-fns/locale/es).
- No pases el formateador a archivos enteros. En un archivo de más de 1.000 líneas, cambio mínimo y propón trocearlo aparte.
- Busca por nombre o por texto con git grep -n, no por número de línea (rg puede no estar). Un test que busque texto no puede depender de rg.
- Es TanStack Start: no hay index.html y el <head> está en src/routes/__root.tsx.
- Si la maqueta y el texto aprobado no coinciden, usa el texto aprobado y dilo en la PR.

### Zonas delicadas (avísalo con «Toca zona delicada: …»)
- Acceso, roles y permisos. Políticas de la base (RLS, GRANT, SECURITY DEFINER). Migraciones. Secretos y .github/workflows/. Correos o mensajes a personas. Configuración de Lovable (vite.config.ts, src/router.tsx, src/start.ts, src/server.ts, .lovable/). Datos personales.
- Solo lectura, porque los genera Lovable: src/integrations/supabase/, src/routeTree.gen.ts y drizzle/.
- Ningún secreto ni dato real en el repo, en la PR, en Linear ni en Tana.
- A .github/workflows/ no se puede subir: deja el parche en la tarea y dilo en «Falta:».

### Base de datos
- Cada cambio, con una migración en supabase/migrations/:
  - nombre con la fecha y la hora delante, como las que ya hay en la carpeta;
  - SQL que se puede repetir sin romper nada;
  - su deshacer en supabase/deshacer/;
  - copia previa de las definiciones en supabase/copias-previas/, y de las filas, dentro de la base, en el esquema copias (nunca en el repo).
- Pruébala en una base desechable con scripts/probar-migraciones.sh.
- Nunca escribas en drizzle/migrations/: ahí deja Lovable la migración oficial. Úsala como referencia del esquema real.
- Antes de escribir en una tabla, mira sus políticas: sin política, un update cambia cero filas y no da error.
- Si una tabla nueva no tiene tipos, tipa a mano y dilo en la PR.

### Qué necesita el sí de Gonzalo (hoja aprobada el 9 dic 2026)
- Necesita su sí literal antes de hacerlo:
  - quién entra y qué puede hacer: acceso, papeles, permisos y la forma de entrar o de invitar;
  - borrar o cambiar datos que ya existen (añadir datos nuevos no cuenta);
  - dinero: precios, costes, importes, facturas, liquidaciones y las cuentas que los calculan;
  - mensajes a personas: correos, avisos o respuestas que le llegan a un usuario o a un cliente;
  - claves y secretos: crearlos, cambiarlos o darles un uso nuevo;
  - datos reales donde hoy solo hay datos de ejemplo;
  - publicar un cambio visible sin capturas, o publicar con el CI en rojo;
  - empezar algo no aprobado: una etapa nueva, una función que nadie ha pedido o un servicio de fuera que cueste dinero;
  - lo propio de cada app, que está en su parte de este archivo.
- No necesita su sí; se hace y se cuenta en el informe: textos, estilos y documentos; cambios visibles con capturas a 390 y 1440; arreglar fallos y poner al día piezas con fallos de seguridad; añadir a la base sin tocar lo que ya hay, con copia previa y deshacer (también una tabla nueva con sus permisos, si no cambia lo que alguien ya podía ver o hacer); pruebas y controles nuevos; fusionar con el CI en verde; mirar producción solo leyendo; mover tareas y escribir informes en Linear; apuntar y cerrar líneas en «Pendiente de ti» de Control Center.
- Nunca, aunque parezca cómodo: escribir en producción para probar o iniciar sesión en ella; editar o borrar nada en las fuentes externas del cliente; dejar claves o datos reales en el repo, la PR, Linear o Tana; saltarse o apagar una prueba para que salga en verde.
- Cómo se pregunta:
  - Las dudas que no impiden seguir se guardan y llegan juntas, en un solo mensaje, cada una con la recomendación. Mientras, se sigue con el resto.
  - Lo que necesita su sí: se para solo esa parte, se apunta en «Pendiente de ti» como «decidir», con sus opciones y la recomendada, y se sigue con lo demás.
  - Un sí vale para lo que se preguntó, no para lo siguiente que se le parezca. Si no está claro si algo necesita su sí, se trata como si lo necesitara.
  - Lo que Gonzalo conteste en «Pendiente de ti» vale como su sí, igual que en la conversación, siempre que diga claramente qué aprueba.
  - Ninguna conversación de Claude termina con una pregunta suelta. Lo que espera a Gonzalo, necesite o no su sí, se apunta en «Pendiente de ti» con sus opciones y la recomendada, y el mensaje final dice que está ahí.

### Quién publica
- Los agentes de GitHub dejan la PR en borrador y la tarea en «In review». Nunca publican, ni tocan la base, los secretos o el acceso.
- Claude, en el Proyecto de Gonzalo, hace el ciclo entero y publica sin preguntar lo que no necesita el sí de Gonzalo; lo que lo necesita espera a su sí:
  1. CI en verde y autorrevisión.
  2. Fusión con squash fijando la cabeza revisada (--match-head-commit, nunca --admin), tras traer main con un merge.
  3. Migraciones aditivas, con copia previa y deshacer. Se aplican con query_database y se verifican leyendo; las que quitan algo, después de publicar y con sí.
  4. Publicación con el conector de Lovable (una a la vez: antes, mira que no haya un «Claude · PUBLICANDO» de menos de 20 minutos sin cerrar).
  5. Comprobación en producción con curl: 200, data-commit-sha y textos nuevos.
  6. Tarea a «Done» solo cuando está publicada.
  7. Informe en Linear: «Claude · PUBLICADO», «Claude · EN REVISIÓN» o «Claude · FALLO». Si algo sale mal, para, escribe «Claude · FALLO» y avisa a Gonzalo.
- Lovi ya no revisa estas PR: lee el informe y repasa a las 18:30.

### Conversaciones y coste (Claude, en el Proyecto de Gonzalo)
- Un encargo, una conversación. Al publicar y dejar el informe, se cierra: lo siguiente va en una conversación nueva.
- Lo que tiene que durar (un plan, una decisión, el estado de un trabajo largo) se guarda en un documento de Linear o en docs/, no en la conversación: una conversación nueva tiene que poder seguir solo con eso.
- Las tareas programadas abren una conversación nueva en cada pasada. Nunca despiertan una conversación que ya existe.
- El modelo más capaz, solo para la base de datos, el dinero, el acceso y el diseño de piezas nuevas. Textos, estilos, documentos, revisiones programadas y búsquedas, con uno más barato.

### Linear
- Las tareas están en el equipo GRL, en el proyecto de cada app. Llevan la etiqueta del agente («Claude» o «codex»). Si escribes con la cuenta de Gonzalo, empieza cada comentario por el nombre del agente («Claude:», «Codex:»).
- PR en borrador: «In Progress». PR abierta: «In review». Fusionada no es publicada: «Done» solo cuando está publicada y comprobada.
- Encargo directo de Gonzalo sin tarea: búscala y, si no existe, créala antes de tocar nada (objetivo, lo que se ve al terminar y proyecto de la app). Claude pregunta las dudas en la conversación y deja en «Pendiente de ti» las que queden sin contestar; los agentes de GitHub, en la tarea.
- Al terminar: trae main con un merge, repite tests y build, sube la rama, pasa la tarea a «In review» y deja un comentario «terminado» con el enlace a la PR y «Lo que me costó:».
<!-- BASE:END -->

## Lo propio de NOMBRE DE LA APP

<!-- MOLDE: al dar de alta la app, rellena esta parte y la de abajo con lo que diga Gonzalo y borra este aviso. -->

App de CLIENTE para QUÉ HACE. Interfaz en español de España. Stack: React 19, TanStack Start y Router (rutas por archivo,
ver `src/routes/README.md`), Vite, Tailwind 4, shadcn/ui y Lovable Cloud (datos en Europa). Gestor de paquetes: **bun**.
Nació del molde de apps (kit, `plantillas/molde/`, GRL-931): entrar y usuarios, «Reportar un problema», el menú, los
avisos de fallos y el alta en Control Center ya vienen puestos. Proyecto de Linear: PENDIENTE.

### Calidad
- `npm run comprobar` existe desde el primer día (guion con la sesión de mentira del kit).
- Fechas en pantalla como «Hoy, 09:40», «Ayer, 17:12» o «21 oct» (`formatoMomento` del kit).

### Zonas delicadas propias
- Acceso e identidad: `src/routes/login.tsx`, `src/routes/activar.tsx`, `src/routes/usuarios.tsx`,
  `src/lib/sesion.ts`, `src/lib/usuarios*.ts`, la migración `supabase/migrations/20261209000100_acceso.sql`
  (`tiene_acceso_app()`) y `src/integrations/supabase/`. La lógica está en el kit (`kit-apps-gonzalo/acceso`). Alta
  solo por invitación (ficha «Entrar y usuarios»). Cualquier cambio necesita el sí de Gonzalo.
- Políticas de la base: `supabase/migrations/`, `supabase/tests/` y `supabase/config.toml`.
- Datos personales: PENDIENTE (qué datos de personas guarda la app y cuáles no).
- Secretos: `.env` no se lee. `CONTROL_CENTER_WRITE_SECRET` lo guarda Lovable y solo lo usan las funciones
  `escribir-reporte-control-center` y, si la app tiene agentes de IA, `agentes-control-center` (GRL-955).
- Correos: solo los de Supabase Auth para invitar y cambiar la contraseña.

## Ciclo completo de Claude con el conector de Lovable (lo propio de NOMBRE DE LA APP)

El ciclo es el de «Quién publica», en la Base común.

- **Linear:** proyecto PENDIENTE.
- **Lovable:** proyecto PENDIENTE, publicado en PENDIENTE. Claude no usa ningún otro proyecto del conector.
- **Comprobación en producción, sin preguntar a Gonzalo:** solo leyendo, con `curl -L`.
- `main`: PENDIENTE (ruleset «Proteger main (solo PR con CI; excepción Lovable)» si Gonzalo lo pone).
