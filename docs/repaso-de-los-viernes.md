# Repaso de los viernes (GRL-1028)

Etapa 5 del plan «Trabajar con la IA con mucho menos esfuerzo tuyo», aprobada por Gonzalo el 13 dic 2026. Lo hace
una tarea programada del proyecto «Base Común» cada viernes a las 7:43 (Madrid), en una conversación nueva. Sustituye
al repaso a mano de «Lo que me costó» que hacía Lovi (el último, del 23 nov).

Tres cosas, en este orden: recoger lo que Gonzalo contestó la semana anterior, proponer las reglas nuevas de esta
semana y apuntar las cuatro cifras en Control Center.

## Dónde está cada cosa

- Repos: los seis del proyecto (`kit-apps-gonzalo`, `cse-singular-stays`, `terrats`, `demo-cuadro-de-mando`,
  `customer-hub`, `arrebola-core-engine`), todos de `groman-prog`.
- Linear: equipo GRL. Proyectos de las apps: P-GRL-15 (CSE), P-GRL-14 (Terrats), P-GRL-10 (Core Arrebola), P-GRL-9
  (Control Center) y P-GRL-16 (Base común de las apps). Tarea de este repaso: GRL-1028.
- «Pendiente de ti»: tabla `pendientes_gonzalo` de Control Center (Lovable `4429b7e5-1117-44e0-9b46-5af11ad1448e`).
- Cifras: tabla `cifras_semana` del mismo proyecto. Se ven en Control Center, vista «Estado», bloque «Cómo va el trabajo».
- Gasto: créditos del workspace de Lovable `82c1a8c333de27e2f05c` (`get_workspace_credit_usage`).
- Registro de mejoras de Tana: nodo «🧪 Registro de mejoras del sistema» `NKJVpcfIVKNp`.

La ventana del repaso son los 7 días anteriores a la hora en que corre. La «semana» es el lunes de esa misma semana.

## 1. Recoger lo que contestó Gonzalo

Las propuestas del viernes anterior están en «Pendiente de ti» con clave `viernes-<AAAA-MM-DD>-<n>` y en una PR del kit
en borrador con el título `GRL-1028: reglas propuestas del <fecha>`.

1. Lee, solo leyendo, las filas con esa clave. Si la revisión diaria ya las cerró, no repitas nada.
2. Por cada respuesta:
   - «Sí, adelante»: la propuesta se queda en la PR.
   - «No»: quítala de la PR con un commit nuevo (nunca reescribas lo subido).
   - «Quiero hablarlo» o una respuesta que no se entiende: quítala de la PR, déjala abierta y díselo en el mensaje final.
   - Sin respuesta: quítala de la PR y vuelve a proponerla hoy si sigue repitiéndose (paso 2). Cierra la línea vieja.
3. Si en la PR queda algo aceptado: CI en verde, autorrevisión y fusión con squash fijando la cabeza revisada
   (excepción del proyecto P-GRL-16: Claude fusiona sus PR del kit). Si cambia algo común (`base/comunes.json`, el
   bloque BASE o una receta común), apunta en la tarea que lo lleva a las apps la revisión diaria («poner al día lo
   común», receta `tanda`). Si no queda nada, cierra la PR sin fusionar.
4. Cada propuesta aceptada y fusionada entra en el Registro de mejoras de Tana como hijo de `NKJVpcfIVKNp`, igual que
   las demás entradas: nombre «<fecha> · <la regla en una frase> #mejora», con «Fecha inicio» (hoy), «Responsable»
   (Claude), «Cómo medir» (qué «Lo que me costó» dejaría de repetirse) y «Estado» Prueba.
5. Cierra cada línea recogida (`cerrado_en` ahora, `cerrado_por` «Claude») y apúntalo en GRL-1028
   («Claude: Gonzalo contestó desde Control Center: …»).

## 2. Proponer las reglas de esta semana

1. **Lee lo de la semana:**
   - las PR de los seis repos abiertas, actualizadas o fusionadas en la ventana: su línea «Lo que me costó:»
     (`gh api -X GET search/issues -f q='"Lo que me costó" is:pr user:groman-prog updated:>=<fecha>'`, página a página,
     y lee el cuerpo de cada una);
   - en Linear, los comentarios de la ventana que empiezan por «Claude · FALLO» o que traen «Lo que me costó:»
     (tareas del equipo GRL actualizadas en la ventana, `list_comments` de cada una).
   - Descarta «nada» y lo que no dice qué costó.
2. **Agrupa** lo que dice lo mismo con otras palabras. Un grupo cuenta si se repite **dos veces o más** en la ventana,
   o si es un «Claude · FALLO». Lo suelto no se propone: apúntalo en el informe como «visto una vez».
3. **Mira antes si ya está resuelto:** busca en `base/bloque-base.md`, `base/comunes/docs/estandar-construccion.md`, `docs/guia.md`, las recetas de
   `base/comunes/skills/`, este documento y el `AGENTS.md` de la app. Si la regla existe y no se cumple, la propuesta
   es hacerla cumplir (un paso de un control, una línea en una receta), no repetirla.
4. **Escribe una sola PR al kit**, en borrador, rama `claude/repaso-viernes-<AAAA-MM-DD>`, título
   `GRL-1028: reglas propuestas del <fecha>`. Un commit por propuesta, para poder quitarla sola. Dónde va cada cosa:
   - una regla de cómo se trabaja: `base/bloque-base.md` (sube de versión solo si Gonzalo acepta; ver `base/README.md`);
   - un paso que falta: la receta común que toca, en `base/comunes/skills/` (y la huella anterior en
     `base/comunes.json`);
   - algo que se puede comprobar solo: un paso de «Sigue la Base» en `base/ci.sh` o `scripts/base-comprobar.ts`, con
     su prueba.
   - Lo que solo afecta a una app no va al kit: apúntalo en el informe para su tarea.
   - Como mucho **cinco propuestas** por viernes, las que más se repiten.
   - En la descripción, por propuesta: qué se repite (con enlaces a las PR o tareas y cuántas veces), qué cambia y
     qué se deja de hacer. Sigue la plantilla del kit y deja `CHANGELOG.md` para cuando se fusione.
5. **Una línea por propuesta en «Pendiente de ti»:** tipo `decidir`, app «Base común», clave
   `viernes-<AAAA-MM-DD>-<n>`, texto de menos de 300 caracteres en lenguaje llano («Regla nueva: …. Evita …, que pasó
   N veces esta semana.»), opciones `{"Sí, adelante","No","Quiero hablarlo"}`, recomendada la que propongas, enlace a la
   PR y `explicacion` con el detalle, los enlaces y esta frase al final: «Tu respuesta la recoge el repaso del viernes
   siguiente, no la revisión diaria.» Antes, mira que no haya ya una línea abierta con la misma clave.
6. Si no hay nada que se repita, no abras PR: dilo en el informe.

## 3. Las cuatro cifras

Calcula y apunta una fila en `cifras_semana` (una por semana; si ya está, se corrige):

| Columna | Qué es | De dónde sale |
| --- | --- | --- |
| `preguntas_abiertas` | Líneas abiertas en «Pendiente de ti» ahora | `count(*)` de `pendientes_gonzalo` con `cerrado_en` nulo, después de los pasos 1 y 2 |
| `encargos_publicados` | Tareas que pasaron a «Done» en la ventana | Linear, equipo GRL, los cinco proyectos de arriba, `completedAt` en la ventana (sin las canceladas) |
| `dias_idea_publicado` | Mediana de días desde que se creó la tarea hasta «Done», con un decimal | `completedAt − createdAt` de esas tareas; nulo si no hay ninguna |
| `pr_por_encargo` | PR fusionadas de esas tareas entre el número de tareas, con dos decimales | PR fusionadas de los seis repos con el código GRL de la tarea en el título; sin las de Dependabot; nulo si no hay tareas |
| `gasto_construir` | Créditos de Lovable en construir y cambiar apps | `get_workspace_credit_usage` de los 7 días (UTC), sin `interval`: `build` |
| `gasto_apps` | Créditos de las apps en marcha, sin la IA | `run − gateway` |
| `gasto_ia` | Créditos de la IA de las apps | `gateway` |

```sql
insert into public.cifras_semana (semana, preguntas_abiertas, encargos_publicados, dias_idea_publicado,
  pr_por_encargo, gasto_construir, gasto_apps, gasto_ia, nota, creado_por)
values ('<lunes>', <n>, <n>, <días o null>, <pr o null>, <build>, <run - gateway>, <gateway>, <nota o null>, 'Claude')
on conflict (semana) do update set preguntas_abiertas = excluded.preguntas_abiertas,
  encargos_publicados = excluded.encargos_publicados, dias_idea_publicado = excluded.dias_idea_publicado,
  pr_por_encargo = excluded.pr_por_encargo, gasto_construir = excluded.gasto_construir,
  gasto_apps = excluded.gasto_apps, gasto_ia = excluded.gasto_ia, nota = excluded.nota,
  creado_por = excluded.creado_por, actualizado_en = now();
```

- Es lo único que se escribe en esa tabla. Se aplica con `query_database` y se comprueba leyendo la fila.
- `nota`: una frase solo si algo no se pudo medir (por ejemplo, el gasto de Lovable no se pudo leer). Nunca datos de
  clientes.
- El gasto de las conversaciones de Claude no se puede leer desde aquí: no se apunta ni se estima.

## Informe y mensaje

- Comentario en GRL-1028 que empieza por «Claude · REPASO DE LOS VIERNES <fecha>»: lo recogido de la semana anterior,
  las propuestas (con la PR), lo visto una vez, lo que es de una sola app y las cuatro cifras.
- Mensaje final a Gonzalo, corto y en llano: cuántas reglas propones y que las tiene en «Pendiente de ti», lo que se
  aceptó y ya está en marcha, y las cuatro cifras en una línea. Si no hay nada nuevo, una sola línea.

## Lo que no hace

- No cambia código de las apps ni publica. No toca bases de datos salvo la fila de `cifras_semana` y las líneas de
  «Pendiente de ti». No toca secretos, accesos ni `.github/workflows/`.
- No fusiona nada que Gonzalo no haya aceptado.
- No escribe a los bots ni cambia sus rutinas.
