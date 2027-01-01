# Historial de cambios del kit

Lo que cambia en las piezas comunes, de lo más nuevo a lo más viejo (GRL-930). Cada versión dice el commit
que fijan las apps en `package.json` (`github:groman-prog/kit-apps-gonzalo#<commit>`), si se ve en las apps y qué
hay que hacer en ellas para adoptarla.

Reglas:

- Cada PR del kit que cambia el paquete, lo común (`base/comunes.json`) o los controles añade aquí su línea, en
  la versión de `package.json`. Una prueba comprueba que la versión de `package.json` tiene su apartado.
- Si cambia el paquete, se sube la versión (`package.json` y `VERSION_PAQUETE`). Parche: arreglo sin cambiar
  cómo se usa. Menor: algo nuevo que no rompe nada. Mayor: hay que cambiar las apps.
- Antes de fusionar un cambio del paquete o de lo común: `bash scripts/probar-en-apps.sh` (tipos, tests y build de las
  cuatro apps con el kit de la carpeta). Su resumen va en «## Prueba» de la PR.
- «Se ve: sí» quiere decir que la tanda que lo lleve a las apps necesita capturas a 390 y 1440.

## 1.11.0 (31 dic 2026)

- GRL-1028 (repaso de los viernes del 25 dic, tres propuestas aceptadas por Gonzalo el 31 dic 2026): solo textos de lo
  común. La receta `capturas-de-pantalla` manda usar lo nuevo en el navegador, no solo fotografiarlo, y dice qué filtros
  no imita la sesión de mentira; el estándar de construcción suma el punto 13 (las pruebas que fijan una regla que
  cambia se buscan antes y se nombran en la PR, sin avisar a Gonzalo). El paquete no cambia. Se ve: no. En las apps: la
  próxima tanda de comunes (hasta entonces, «Sigue la Base» solo avisa).
- Issue 617 de Core Arrebola: en la tabla común, la fila hija cuyo detalle está abierto se resalta igual que la fila
  seleccionada (TA17), con la propiedad opcional `seleccionada` de `hijas` (`kit-apps-gonzalo/tabla`). Si la hija no se ve
  (fila plegada o tabla estrecha), se resalta la fila de la que cuelga. Se ve: solo en las tablas que la usen. En las apps: nada, salvo en la pantalla que la use. (La 1.10.0 es la de la PR 62.)

## 1.10.0 (31 dic 2026)

- Issue 597 de Core Arrebola (sí de Gonzalo del 31 dic 2026): la tabla común avisa a la app de las filas que quedan tras la
  búsqueda y los filtros, en su orden, con la propiedad opcional `alCambiarFilasVistas` (`kit-apps-gonzalo/tabla`). Sirve
  para que una exportación propia salga con lo que se ve. Se ve: no. En las apps: nada, salvo en la pantalla que la use.
  (La 1.9.0 es la de la PR 61, GRL-1217.)

## 1.9.0 (31 dic 2026)

- GRL-1217 (GRL-1214, decisión de Gonzalo del 31 dic 2026): la parte de arriba de las pantallas es una sola pieza.
  `CabeceraPantalla` (`kit-apps-gonzalo/tabla`) lleva pestañas con contador (o el nombre, si no hay), «i» de información,
  «Más acciones», un botón principal y una línea del medio opcional; con `ContadoresPantalla` para esa línea y
  `SelectorVer` y `MenuVer` para el «Ver» de la barra de la tabla. En el móvil, los botones van junto a «Menú» si la
  app deja el sitio (`data-kit-ranura="cabecera"` o `ranuraMovil`). La forma de antes (`titulo` y `children`) sigue
  valiendo. Norma nueva NA2 en `docs/guia.md`. Se ve: solo en las pantallas que la usen. En las apps: subir el kit y
  pasar las pantallas por tandas.

## 1.8.0 (30 dic 2026)

- GRL-1000 (decisión de Gonzalo del 10 dic 2026): en la tabla común, cada pantalla dice qué columnas salen fijas con
  `fija: true` en la columna (`kit-apps-gonzalo/tabla`). Salen junto a la primera y no se quitan por falta de ancho,
  tampoco en el móvil; «Restablecer columnas» vuelve a ellas. Las fijas que no caben pegadas a la izquierda (también las que
  fija la persona) se pintan a continuación y se llega a ellas desplazando la tabla de lado; antes no se podían ver
  enteras. Quien ya tenía columnas guardadas en una tabla conserva las suyas. Se ve: solo en las tablas que lo usen o
  con columnas fijas más anchas que la pantalla. En las apps: subir el kit y poner `fija: true` donde haga falta.

## 1.7.0 (17 dic 2026)

- GRL-1194: el molde vuelve a pasar `scripts/probar-molde.sh`. La prueba que compara la lista de modelos de su función
  `agentes-control-center` con la del paquete pasa al kit (`scripts/molde.test.ts`), porque solo aquí están las dos; el
  molde se pone al día con la Base v4 y lo común; y el guion pone los workflows de los agentes, que en una app pega
  Gonzalo. El paquete no cambia. Se ve: no. En las apps: nada.
- GRL-1192 (sí de Gonzalo del 30 dic 2026): en el molde, la función `agentes-control-center` acepta además el modelo
  `claude-proyecto` («Claude, en pruebas»: Claude desde el proyecto de la app, sin la IA de Lovable), solo con «propone» y
  sin topes ni precios. El paquete no cambia. Se ve: no. En las apps con un agente así (CSE): copiar el cambio de
  `manejador.ts` con su prueba.
- GRL-1028 (repaso de los viernes del 18 dic, cinco «Sí, adelante» de Gonzalo ese mismo día): solo textos de lo común.
  La receta `capturas-de-pantalla` dice cómo pasar `comprobar` y `e2e` en el entorno de Claude y cómo contestar las
  funciones de servidor y los roles sin páginas temporales; la receta `base-de-datos` manda mirar antes las pruebas que
  recorren todas las tablas y las migraciones de las PR abiertas; y los datos comunes suman el 403 de `bun install` con
  el kit y el lint de lo cambiado cuando el de `main` ya falla. El paquete no cambia. Se ve: no. En las apps: la próxima
  tanda de comunes (hasta entonces, «Sigue la Base» solo avisa).
- GRL-1097 (los agentes no respondían en Core Arrebola con GPT-6): los modelos GPT-6 no admiten la respuesta con
  herramienta que usan los agentes, y la pasarela contestaba 400. En el paquete (`kit-apps-gonzalo/agentes`):
  `modeloAdmiteHerramientas` y `PREFIJOS_MODELO_AGENTES` (GPT-5.x, chat-latest y Gemini de texto);
  `puedeEjecutar` para con motivo «modelo» sin llamar a la IA ni gastar, con un mensaje en llano
  (`mensajeModeloNoVale`); y el error de la pasarela guarda su motivo exacto (`detalleDeError`). En el molde: la
  función `agentes-control-center` rechaza (400) un modelo que no sirve al guardar los ajustes. Se ve: no. En las
  apps con agentes: subir el kit y copiar el cambio de `manejador.ts` con su prueba.

## 1.6.0 (17 dic 2026)

- GRL-1089 (aprendizaje de los agentes, sí de Gonzalo del 17 dic 2026, GRL-1085): cada corrección dice qué era lo
  correcto y quién la hizo. En el paquete: `Medida.valorFinal` (`kit-apps-gonzalo/agentes`; `compararPropuesta` lo da
  hecho) y `ComentarPropuesta` con `pedir`, que abre solo el recuadro al corregir o rechazar, sin obligar
  (`kit-apps-gonzalo/agentes-pantalla`). En el molde: la migración `20261217000112_agentes_aprendizaje.sql`
  (`agente_decision.valor_final`; los casos para Control Center traen el valor final y el correo de quien corrigió),
  con su deshacer y su prueba. La receta `agente-nuevo` lo cuenta. Se ve: sí (el recuadro se abre solo). En las apps
  con agentes: copiar la migración, pasar `valorFinal` y `pedir` en la pantalla donde se revisa.

## 1.5.0 (15 dic 2026)

- GRL-1051: franja «Tienes una respuesta a tu reporte» y cierre de reportes a los 7 días sin contestar, desde Core Arrebola
  (GRL-965, decisión de Gonzalo del 15 dic 2026), sin cambiar cómo funcionan. En el paquete (`kit-apps-gonzalo/reportes`):
  `AvisoRespuestaReporte`, `franjaDeRespuestas`, `pendientesDeAvisos` (apps con tabla `notificacion`) y
  `pendientesDeReportes` (apps sin ella, con `recordarAlVer`). En el molde: la franja en el marco y la migración
  `20261215000111_cerrar_reportes_sin_contestar.sql` (tarea nocturna de pg_cron, copia del estado anterior en `copias`), con
  su deshacer y su prueba. Se ve: sí. En las apps: una PR por app con la franja y la migración; cierra reportes que ya
  existen, así que necesita el sí de Gonzalo con el número de reportes que se cerrarían la primera noche.

## 1.4.0 (15 dic 2026)

- GRL-1054: la tabla común despliega filas (sí de Gonzalo del 15 dic 2026). Con `hijas` (`de`, `idHija`, `nombrePlural`,
  `nombreFila`) y `celdaHija` en cada columna, una fila lleva un chevron (TA8, TA9) y, en el ordenador, sus hijas salen
  debajo con las mismas columnas, sangradas 20 px (`PASO_NIVEL`, TA7), y se pueden editar ahí mismo; en una pantalla
  estrecha se abren en un panel a pantalla completa con «Volver» (excepción a TA6 aprobada por Gonzalo). Teclado:
  derecha abre, izquierda cierra (TA19). Las filas abiertas no se recuerdan y «Exportar» baja solo las filas padre.
  Con `hijas.alPulsar`, pulsar una hija (o Intro) abre su detalle; en el panel del móvil, su nombre es un botón, y
  un control marcado con `data-cierra-panel` cierra el panel. `textoBusqueda` añade a la búsqueda texto que no sale en
  las columnas (por ejemplo, los formatos y lotes de las líneas).
  Página de muestra nueva: `/tabla-pedidos`. No cambia nada en las tablas que no pasan `hijas`. Se ve: sí (solo donde
  se use). En las apps: nada hasta que una pantalla lo use (Asignación a pedido y Expediciones de Core, GRL-979 y GRL-980).

## 1.3.0 (15 dic 2026)

- GRL-1053: colores en la tabla común (encargo de Gonzalo del 15 dic 2026). Dos propiedades nuevas de columna:
  `negativoEnRojo` pinta en rojo, con el «−» y un icono de aviso, los negativos de las celdas, del total del pie y de
  los subtotales de grupo (CO3, CO5, TI9); `celdaTotal` deja que la app pinte el total y los subtotales a su manera
  (por ejemplo, verde si es real y amarillo si es estimado), igual que `celda` en las filas. Los totales calculados
  (por ejemplo, una media ponderada) ya se podían hacer con `total` como función. Se ve: sí, solo donde una app lo
  use. En las apps: nada hasta que una pantalla lo pida (la primera, Costes de Core, GRL-982).

## 1.2.0 (12 dic 2026)

- GRL-1021: un agente puede leer un PDF o una imagen. En `kit-apps-gonzalo/agentes`, `mensaje` puede devolver partes
  en lugar de texto, con `parteTexto` y `parteArchivo` (PDF como «file», JPG y PNG como «image_url»; otro tipo lanza
  un error). Primer agente: el de facturas del correo de CSE. Menor. Se ve: no. En las apps: nada, salvo fijar el
  commit si van a usarlo.

## 1.1.0 (12 dic 2026)

- GRL-1026: las reglas en un solo sitio (plan «Trabajar con la IA con mucho menos esfuerzo tuyo», etapa 3, sí de Gonzalo
  del 13 dic 2026). Base v4: se leen `docs/estandar-construccion.md` y `docs/datos-confirmados-comunes.md`, y las reglas
  solo viven en la Base y en lo común. Comunes nuevos: el estándar, los datos confirmados comunes y los workflows de los
  agentes (`claude-code.yml`, `claude-opus.yml`, `claude-fable.yml`, `aviso-fin-claude.yml`), que ya solo dicen «lee
  AGENTS.md». El aviso de fin deja un solo aviso (la tarea de Linear a «In review»; sin tarea, un comentario) y se retira
  `avisar-lovi.yml`. La v3 se admite hasta el 15 ene 2027. Se ve: no. En las apps: tanda de lo común y del bloque v4;
  Gonzalo pega los workflows una vez y borra `avisar-lovi.yml`.
- GRL-1025: receta común nueva `consultar-bot` (Claude pregunta a Lovi o a Ramón por el buzón de Tana, con una clave por bot; sí de
  Gonzalo del 13 dic 2026, sin Jefe ni Alfred) y paso nuevo en `publicar`: si la PR cambia lo que ven los bots, se avisa a Lovi
  con esa receta. Se ve: no. En las apps: tanda de lo común.
- GRL-1023: Base v3 en `base/bloque-base.md` (plan «Trabajar con la IA con mucho menos esfuerzo tuyo», etapa 1, aprobado por
  Gonzalo el 13 dic 2026). Tres cosas nuevas: ninguna conversación de Claude termina con una pregunta suelta (va a
  «Pendiente de ti»); un encargo es una conversación, lo que dura se guarda en Linear o en `docs/` y las tareas
  programadas abren conversación nueva; y el modelo más capaz solo para base de datos, dinero, acceso y piezas nuevas.
  La v2 se guarda en `base/bloque-base-anterior.md` y se admite hasta el 15 ene 2027. Se ve: no. En las apps: pasar el
  bloque BASE de `AGENTS.md` a v3 (tanda) y ponerlo también en el conocimiento del workspace de Lovable.
- GRL-1016 (para GRL-1014): tipo de agente nuevo `revisar_lectura` («Revisor de lectura») en `TIPOS` de `kit-apps-gonzalo/agentes`
  (sí de Gonzalo del 12 dic 2026). Lee por su cuenta un documento que ya leyó un programa con reglas fijas; la app
  compara las dos lecturas y lo que no coincide queda como duda. Primer agente: el de pedidos del correo de Core
  Arrebola. Menor. Se ve: no. En las apps: nada, salvo fijar el commit si van a usarlo.
- GRL-1013: migración del molde `20261213000110_agentes_consumo.sql`, con su deshacer y su prueba
  `rls_agentes_consumo.sql`: cada día del resumen de agentes lleva el tiempo (medio y máximo, sin paradas) y quién
  lanzó las ejecuciones (persona, tarea o prueba). Guía en `docs/agentes.md`. Se ve: no (lo pinta Control Center).
  En las apps con agentes: copiar la migración con su nombre, con copia previa y deshacer.
- GRL-1012: la prueba del molde `rls_agentes_exito.sql` limpia la sesión antes de la parte del servidor (en Terrats,
  el disparador que firma las filas usaba el usuario del bloque anterior). Se ve: no. Las apps ya la tienen así.

## 1.0.0 (12 dic 2026)

- GRL-1012: los agentes de IA miden su éxito y recogen opiniones. Mayor: `definirAgente` exige `exito`
  (`{ queEsUnAcierto, campos }`); sin él, el agente falla al cargar.
  - `kit-apps-gonzalo/agentes`: `registrarDecision(id, decision, quien, medida)` con `resultado` (`acierto`,
    `corregida` o `rechazada`), `etapa`, `aciertos` y `total`, `camposCorregidos` y `comentario`; piezas nuevas
    `compararPropuesta`, `columnasDeMedida`, `errorDeExito`, `RESULTADOS` y `MAX_COMENTARIO`.
  - `kit-apps-gonzalo/agentes-pantalla` (nuevo): `ComentarPropuesta`, el botón y el diálogo comunes para comentar
    una propuesta (botón Guardar y aviso de cambios sin guardar). Muestra en `/componentes`.
  - Molde: migración `20261212000109_agentes_exito.sql` (columnas `que_es_acierto` y de la medida en
    `agente_decision`, cifras de éxito por día y por versión en el resumen y `agente_casos_para_control_center`),
    su deshacer y `rls_agentes_exito.sql`; `rls_agentes.sql` ya no exige la lista exacta de campos del resumen.
    La puerta `agentes-control-center` gana la acción `casos` (solo lee).
  - Plantilla `plantillas/agente-nuevo/ficha-de-alta.md`, receta `agente-nuevo` y `docs/agentes.md` al día.
  - Se ve: sí, en las pantallas donde se revisa una propuesta («Comentar la propuesta»). En las apps con agentes
    (hoy Terrats): copiar la migración, su deshacer y su prueba, poner `rls_agentes.sql` al día, añadir `exito` a
    cada agente y sembrar `que_es_acierto`, actualizar la puerta y desplegarla, y mandar la medida en cada
    decisión. Las demás apps no cambian.

- **Receta para crear un agente de IA (GRL-998).** Guía `docs/agentes.md` y receta común `agente-nuevo`
  (`base/comunes/skills/agente-nuevo/SKILL.md`, nueva en `base/comunes.json`): todos los agentes se crean con
  `kit-apps-gonzalo/agentes` y se gobiernan desde Control Center. Se ve: no. En las apps: copiar la receta con la
  próxima tanda de comunes (hasta entonces, «Sigue la Base» solo avisa). El paquete no cambia.

## 0.12.0 (11 dic 2026)

- GRL-988: la tabla común trae «Exportar CSV» además de «Exportar a Excel», en un menú «Exportar» que sale en toda
  tabla sin configurarlo (la app lo quita con `exportable={false}`). Los dos bajan lo que se ve: columnas visibles en
  su orden, filtros, búsqueda, orden y, si la tabla está agrupada, las filas grupo a grupo con la columna del grupo
  delante. El CSV va en UTF-8 con BOM, separado por punto y coma, con coma decimal y fechas dd/mm/aaaa, y protege
  los textos que empiezan por `=`, `+`, `-` o `@`. Piezas nuevas en `kit-apps-gonzalo/tabla`: `crearCsv`,
  `celdaCsv`, `descargarCsv`, `nombreArchivoCsv`, `SEPARADOR_CSV` y `hojaDeLaVista`. Guía: TA28 al día. Se ve: sí
  (el botón «Exportar» abre un menú en vez de bajar el Excel directamente). Para adoptarla: subir el kit, copiar la
  guía y cambiar las pruebas que pulsan «Exportar a Excel» para que abran antes «Exportar».

## 0.11.0 (11 dic 2026)

- GRL-1003: con versión nueva, el aviso recarga la página solo si nadie ha tocado la app en 60 minutos (Gonzalo,
  11 dic 2026) y no hay nada a medias: un formulario que avisa al cerrar (`beforeunload`), un diálogo abierto o el
  cursor en un campo. Pensado para los ordenadores que se quedan encendidos con la sesión abierta. Se apaga con
  `recargarTrasInactividadMs={null}`. Se ve: no (el aviso es el mismo). Para adoptarla: subir el kit.

## 0.10.0 (11 dic 2026)

- GRL-1003 (hija de GRL-556): aviso «Hay una versión nueva» común, en `kit-apps-gonzalo/version`. Mira el HTML
  publicado al abrir, cada 5 minutos con la pestaña a la vista y al volver a ella; si cambian los archivos de la app
  (o el `data-commit-sha`), enseña abajo un aviso fijo con «Recargar». No recarga sola. Si un trozo de la app no carga
  justo después de publicar, recarga una sola vez. No hace falta tocar `vite.config.ts`. Se ve: sí. Para adoptarla:
  subir el kit, poner `<AvisoVersionNueva />` en el marco con sesión y llamar a `instalarRecargaPorTrozo()` una vez
  desde `__root.tsx`.

## 0.9.0 (10 dic 2026)

- GRL-832: la copia diaria deja de ir a trozos de 3 segundos. Cada app tiene su propia tarea programada en la base
  (`plantillas/copias/tarea-propia.sql`), que espera hasta 4 minutos, y una llamada hace la copia entera. Si se
  corta a mitad, la siguiente sigue donde se quedó. La clave de la tarea vive solo en la caja fuerte (Vault) de la
  base y la ruta la comprueba con `autenticarConToken`. Se ve: no. Para adoptarla: subir el kit, aplicar la
  plantilla en una migración (necesita el sí de Gonzalo, porque crea una clave), cambiar la ruta a
  `autenticarConToken` y quitar la tarea de la herramienta de Lovable.

## 0.8.0 (10 dic 2026)

- GRL-832: `kit-apps-gonzalo/copias`, la copia diaria de las apps en Scaleway, traída de Terrats (cifrado con la
  llave pública de Gonzalo, cliente de Scaleway con retención de 30 días, manifiesto y ruta de la tarea nocturna).
  Nuevo: **por tandas** de 3 segundos que siguen donde se quedó la anterior, porque la tarea programada de Lovable
  corta a los 5 segundos y, al cortar, el servidor deja de trabajar (noche del 10 dic). Nuevo también: **reintentos
  con espera creciente** tras un fallo (5, 10, 20 y 40 minutos; decisión de Gonzalo del 10 dic 2026). Guía en
  `docs/copias.md`. Se ve: no. En las apps: Terrats cambia su copia por esta y añade la tabla `copias_progreso`; las
  demás, cuando Gonzalo diga que empiecen sus copias.

- GRL-955: el molde trae la puerta `agentes-control-center` (Control Center configura los agentes de IA de la app con
  la misma clave de escritura: interruptor, modelo, instrucciones, versión, autonomía, topes y precios), su
  migración `20261210000107_agentes_configurar.sql` (función `agente_configurar_desde_control_center`, solo el
  servidor; nunca crea agentes ni acepta una versión anterior), su deshacer, `rls_agentes_configurar.sql`, su test y
  el bloque de `config.toml.molde`. Los importes pasan a ser millonésimas de crédito de Lovable (Gonzalo, 10 dic
  2026). El paquete no cambia. Se ve: no. En las apps: solo las que tienen agentes (Terrats).

- GRL-963: la receta `publicar` despliega aparte las funciones de servidor que cambian (`deploy_project` no lo hace) y
  comprueba que responden con lo nuevo. Se ve: no. En las apps: tanda de lo común.

## 0.7.0 (9 dic 2026)

- GRL-950: `kit-apps-gonzalo/agentes`, la pieza común de los agentes de IA (solo servidor): llamada a la pasarela de
  IA de Lovable, configuración que manda Control Center (interruptor, modelo, instrucciones, autonomía y topes),
  ejecución con rastro y coste estimado, y decisión de la persona o del agente. SQL en el molde
  (`20261209000106_agentes.sql`, su deshacer y `rls_agentes.sql`). Se ve: no. En las apps: nada hasta que tengan un
  agente (primero Terrats, GRL-951). También sube `package.json` a 0.7.0, que se quedó en 0.5.0 al publicar la 0.6.0.

## 0.6.0 (9 dic 2026, commit 77da593)

- GRL-930: `scripts/probar-en-apps.sh` (prueba un cambio del kit en las cuatro apps antes de fusionarlo), este
  historial y `docs/manual.md` (el manual de Gonzalo). Se ve: no. En las apps: nada.

- GRL-945: el manual pasa a Control Center (botón «Manual»); `docs/manual.md` queda como aviso. Se ve: no. En las apps: nada.

- GRL-931: `kit-apps-gonzalo/reportes` (lógica y consultas de «Reportar un problema», desde la versión de
  CSE), `kit-apps-gonzalo/acceso` (lógica de entrar y usuarios, desde la de CSE; sí de Gonzalo del 9 dic 2026),
  `formatoMomento` («Hoy, 09:40») y el molde de apps nuevas en `plantillas/molde/`, que se prueba entero con
  `bash scripts/probar-molde.sh`. Se ve: no. En las apps: nada
  (las de hoy lo adoptan cuando haya que tocarlas).

## 0.5.0 (9 dic 2026, commit a674429; última línea de lo común en 6827be2)

- GRL-929: entrada `kit-apps-gonzalo/fallos` con la captura de fallos de pantalla y de servidor. Los tres
  archivos `src/lib/fallos*.ts` de las apps pasan a ser comunes y solo llaman al kit.
- GRL-929: recetas de Claude comunes en `.claude/skills/` (publicar, capturas de pantalla, base de datos y tanda).
- ae6a926: `fallos.server.ts` común con la línea partida (formato). 6827be2: las recetas dejan de marcarse «nuevas».
- Se ve: no. En las apps: subir el commit del kit y `base-sincronizar`. Hecho en las cuatro el 9 dic 2026.

## 0.4.0 (9 dic 2026, commit 276a0fe)

- GRL-929: entrada `kit-apps-gonzalo/e2e` con la «sesión de mentira» (base inventada y entrar sin cuenta) y las
  capturas a 390 y 1440, solo para las pruebas. Nunca llega a la app publicada.
- Se ve: no. En las apps: ampliar `e2e/comprobar.spec.ts` con las pantallas de dentro.

## 0.3.3 y controles (9 dic 2026, commits 613aeb2, 0738a8b y b7f3de4)

- GRL-927: un solo fichero de control por app (`base-comun.yml`), que llama a `base/ci.sh`. Se pega una vez.
- GRL-928: Base v2 en `base/bloque-base.md`, con la hoja «Qué necesita tu sí».
- GRL-929: lo común se copia solo (`scripts/base-sincronizar.ts`, `base/comunes.json`) y el aviso de «Sigue la Base»
  si una app se queda atrás; `scripts/tanda.sh` para llevar el mismo cambio a las cuatro apps.
- Se ve: no. En las apps: pegar `base-comun.yml` (hecho) y pasar el bloque BASE a v2 (hecho).

## 0.3.3 (5 dic 2026, commit ec3398f)

- GRL-891: las teclas de un campo dentro de la tabla no mueven de fila. Se ve: sí (en el uso, no en el aspecto).

## 0.3.2 (5 dic 2026, commit 81ed7b5)

- GRL-894: los grupos siguen el orden de la tabla y las capas quedan aisladas. Se ve: sí.

## 0.3.1 (5 dic 2026, commit cac0589)

- GRL-840: en el móvil, lo que añade la app a la barra de la tabla baja de línea. Se ve: sí.

## 0.3.0 (5 dic 2026, commit f87b874)

- GRL-837: tabla y formulario comunes en el paquete (`kit-apps-gonzalo/tabla` y `kit-apps-gonzalo/formulario`). Se ve: sí.

## 0.2.0 (5 dic 2026, commits 043acd1 a 9754830)

- GRL-825: el kit se instala como paquete compilado. GRL-827 y GRL-830: controles comunes «Sigue la Base» y
  «Seguridad». GRL-838: guía común de uso en `docs/guia.md` y filas de 32 px en todas partes. Se ve: sí.

## 0.1.1 (17 oct a 3 nov 2026)

- Código fijo en las tarjetas del tablero, plantillas de alta de app, Carbón como tema por defecto y datos confirmados.

## 0.1.0 (17 oct 2026)

- Primera versión: componentes en `registry/kit`, demo de tareas, pruebas y capturas.
