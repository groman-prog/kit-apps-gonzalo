# Guía común de diseño

*Versión 2.0, aprobada por Gonzalo el 5 dic 2026 (GRL-838). Es igual en el kit y en las cuatro apps (`docs/guia.md`): se cambia en el kit y se copia, nunca en una app sola. Sustituye a `docs/guia-ux-ui.md` y a las reglas generales de cada `docs/diseno.md`.*

> **Qué es común y qué no.** Es común **cómo se usa** la app: medidas, textos, avisos, formularios, tablas y accesibilidad. Cada app conserva **su identidad**: colores, fondos y superficies, tipo de letra, logotipo, iconos propios y su tono. Eso está en el `docs/diseno.md` de cada app y, en el aspecto, manda sobre esta guía.

Parte 1 es la guía. El anexo A trae cada regla con detalle, para quien construye y para la revisión de PR. Si el anexo choca con la Parte 1, manda la Parte 1.

## En qué normas y en qué apps se fija

- **Accesibilidad:** WCAG 2.2, nivel AA. Contraste, foco visible, tamaño de lo que se pulsa, atajos de teclado y que en el móvil no haya que desplazarse de lado.
- **Tablas y medidas:** IBM Carbon y Shopify Polaris, en su versión compacta para apps con muchos datos. Como referencia de uso: Linear, Airtable y Excel.
- **Formularios:** la guía de GOV.UK, la más probada con personas reales.
- **Móvil:** el mínimo de 44 px de Apple para lo que se pulsa con el dedo.
- **Códigos de regla:** los de la guía anterior (TA7, FO13…), así las PR que ya los citan siguen valiendo.

## 0. Compacta y sin ruido

Manda sobre lo demás: la pantalla enseña datos, no explicaciones.

- **Densa por defecto:** filas de 32 px en todas partes y controles de 32 px en escritorio (ES2, ES3). Sin selector de densidad.
- **PR8. El texto justo:** sin subtítulos que repiten el título, sin párrafos de explicación y sin «Aquí puedes…». La ayuda, solo donde la gente se equivoca, y en una línea.
- **PR8. Un botón principal por pantalla.** Lo que se usa poco va en un menú «…».
- **NA2. La parte de arriba es igual en todas las pantallas** (Gonzalo, 31 dic 2026): una línea con las pestañas (o el nombre) y los botones, si hace falta una línea con lo propio de la pantalla, y la barra de la tabla.
- **Sin repetir:** la unidad va en la cabecera de la columna, no en cada celda. Nada se dice dos veces en la misma pantalla.
- **ES7. Sin franjas ni tarjetas de resumen** si el dato cabe en el pie de la tabla.
- **Sin adornos:** ni iconos, ni colores, ni bordes que no digan algo (ver §6).

## 1. Medidas

- **ES2 / MO2. Filas de 32 px en todas partes:** tablas y listas, en escritorio y en el móvil (Gonzalo, 5 dic 2026). En el móvil, la fila entera es la zona que se pulsa.
- **ES3. Botones y campos en escritorio:** 32 px. Barra superior: 48 px.
- **MO1 / BO5 / FO7. Todo lo que se pulsa en el móvil:** al menos 44 × 44 px (botones y campos). Las filas, 32 px (MO2).
- **TI2. Letra.** Cuatro tamaños como máximo, y nunca menos de 12 px. Cada app elige los suyos. En el móvil, los campos de texto van a 16 px, porque si no el iPhone amplía la pantalla al escribir.
- **ES1. Espacios** en múltiplos de 4 px; margen de página de 24 px.
- **ES9. Formularios:** como mucho 672 px de ancho.
- **ES8. Panel de detalle:** 480 px a la derecha, empujando el contenido, con «Cerrar» siempre visible. En el móvil ocupa toda la pantalla, con «Volver».

## 2. Textos

- **PR2 / BO2. Botones.** Tuteo, y verbo más objeto en infinitivo: «Guardar», «Quitar filtros», «Quitar el acceso».
- **BO3. El botón que crea dice qué crea:** «+ Nuevo pedido…». Nunca «+ Añadir» a secas. «Añadir» vale para meter algo que ya existe, como «Añadir del backlog».
- **TI4. Títulos.** Sin punto final y sin preguntas. Los textos de debajo sí llevan punto.
- **ST3. Volver a probar algo que falló:** «Reintentar».
- **TI13. Signos.** Sin exclamaciones, emojis ni el punto medio. Comillas «así» y puntos suspensivos de un solo carácter.
- **TI3. Sin MAYÚSCULAS** decorativas.
- **TI10. Fechas.**
  - En actividad y comentarios: «Hoy, 09:40», «Ayer, 17:12» y «21 oct». Con año solo si no es el actual: «21 oct 2025».
  - En tablas con muchas fechas: «14/10», corto y alineado.
- **TI5–TI8. Importes y cifras.** Formato español, «1.250,00 €», con cifras alineadas a la derecha, también en la cabecera, y sin abreviar con «k».

## 3. Avisos y confirmaciones

- **BO10. Avisos emergentes** (los que salen y se van solos): solo para **errores que no se ven** en la pantalla y para **«Deshacer»**. Nunca para decir que algo salió bien si ya se ve en pantalla.
- **FO5 / FO11. Un error se dice donde ocurre:** junto al campo, o en la misma fila si es una celda.
- **BO9. Avisos y anomalías:** salen de un indicador (icono y número) en la barra o en la fila, nunca como franja entre filas. Un aviso fijo en la página lleva fondo neutro, icono y texto. El color nunca es la única señal.
- **FO13. Borrar o quitar algo:** se confirma con un diálogo cuyo título dice lo mismo que el botón («Quitar el acceso a…»). Nunca «¿Seguro?», y nunca el aviso del navegador.
- **PR5. Lo que se puede deshacer no pide confirmación:** se hace y se ofrece «Deshacer».

## 4. Formularios (GOV.UK)

- **FO1.** Una columna, el nombre del campo encima, la ayuda debajo y el error junto al campo.
- **FO8. El botón cambia:** «Guardar», «Guardando…» y «Guardado». Si te vas con cambios sin guardar: «Tienes cambios sin guardar».
- **FO5. Se comprueba al salir del campo y al enviar**, no mientras escribes. Si hay errores, el cursor va al primero.
- **BO4. Mientras envía**, el botón mantiene su texto y se desactiva. Un botón desactivado dice por qué.
- **Pieza común:** el formulario del kit (`kit-apps-gonzalo/formulario`: `useFormulario`, `Campo`, `BotonGuardar` y el aviso de cambios sin guardar), con fechas e importes escritos igual en todas las apps (GRL-837).

## 5. Tablas y listas

Toda tabla hace lo mismo que la de Compras de Core Arrebola, con Airtable como referencia. Lo que la persona cambia se guarda **por usuario, en la base** (TA31): lo encuentra igual en cualquier ordenador o móvil.

**Lo que hace toda tabla:**

- **TA22. Ordenar** pulsando la cabecera. **Por varias columnas**, como en Airtable: en el menú «Ordenar» se añade una segunda y una tercera; Mayús + clic en la cabecera es el atajo.
- **PR6 / MO9 / TA23. Filtrar por columna**, según su tipo: texto, número, fecha o lista. Los filtros puestos salen como chips que se quitan uno a uno, más «Quitar filtros». En el móvil se pliegan tras «Filtros (N)».
- **TA24. Buscar** en la tabla.
- **TA20. Agrupar por una columna** (proveedor, estado…), con el contador y los subtotales en la cabecera de cada grupo.
- **TA15 / TA16. Ancho de columna:** se arrastra el borde de la cabecera; doble clic vuelve al de fábrica. Con el teclado, flechas.
- **TA25. Mostrar u ocultar columnas** en el menú «Columnas».
- **TA13. Fijar columnas a la izquierda** con la chincheta de ese menú. La primera (el código) va siempre fija; como mucho, tres.
- **BO8 / TA26. Cambiar el orden de las columnas** arrastrando la cabecera. Con el dedo o con el teclado, «Subir» y «Bajar» en el menú «Columnas».
- **TA27. Totales al pie:** suma o media donde tenga sentido, solo de lo filtrado.
- **TA28. Exportar** lo que se ve, a CSV o a Excel, con sus columnas, sus filtros, su orden y sus grupos. El botón «Exportar» sale en toda tabla.
- **TA29. Cargar por partes:** una tabla larga no trae todas las filas de golpe.
- **TA5. Las cabeceras no se van al desplazar** (Gonzalo, 5 dic 2026): la de la pantalla (título y botones), la de la tabla y la de cada grupo se quedan arriba, y los totales abajo, en escritorio y en el móvil.
- **Pieza común:** la tabla del kit (`kit-apps-gonzalo/tabla`, con `CabeceraPantalla`) hace todo lo de esta lista (GRL-837).
- **TA30. Volver a lo de fábrica:** «Restablecer columnas» (anchos, visibles, fijas y orden), al pie del menú «Columnas»; «Restablecer vista» (orden, filtros, búsqueda, grupos y filas abiertas), junto a los filtros. Solo salen si hay algo cambiado.

**Si la tabla lo necesita:**

- **FO9–FO11. Editar en la celda:** doble clic, Intro o F2 abren; Intro o Tab guardan; Esc cancela. Después sale «Deshacer».
- **TA6–TA10. Filas que se despliegan** para ver el detalle debajo, con las mismas columnas.

**Aspecto:**

- **TA1. Cada columna tiene un ancho de fábrica**, alineado como en Linear, y la persona lo cambia. Una línea por fila.
- **MO3. En el móvil**, la página no se desplaza de lado: se desplaza la tabla. Una línea por fila; lo que no cabe se quita por orden de prioridad y va al detalle (TA21).
- **ES6. Sin líneas entre filas.** Se agrupa con espacio, no con rayas ni separadores.
- **ST1. Estados**, en este orden: cargando (un esqueleto quieto, sin ruedas girando), error, vacío y contenido.
- **ST4 / ST5. Vacío.** Un texto que dice qué hacer, con dibujo solo si la marca lo trae. Si está vacío por un filtro: «Quitar filtros».
- **TA17. Fila seleccionada:** resaltada entera, con una barra de 2 px a la izquierda del color de foco de la app.

## 6. Color y estilo

- **CO10. Colores solo con las variables de la app**, nunca escritos a mano. Qué colores y qué fondos son, lo dice el `docs/diseno.md` de cada app.
- **El color dice algo, no decora:**
  - Rojo: error o vencido.
  - Ámbar: aviso, y nunca como color de texto.
  - Verde: solo si la app lo usa para «hecho» o «correcto».
- **Fuera:** sombras, degradados, desenfoques, iconos decorativos y animaciones largas. Iconos de una sola librería, a 16 px.
- **Solo tema claro.**

## 7. Accesibilidad (WCAG 2.2 AA)

- **CO1–CO2. Contraste:** 4,5 a 1 en texto y 3 a 1 en bordes y controles.
- **AC2. Foco siempre visible** al moverse con el teclado.
- **PR7 / AC9. Teclado.** Todo se puede hacer con un botón; los atajos son un extra. Un atajo de una sola tecla se puede desactivar o lleva Ctrl/Cmd: lo exige la norma, para no disparar acciones sin querer.
- **ST8 / IC5. Cada icono sin texto** tiene un nombre que se lee.
- **AC11. Comprobación automática** (axe) en cada cambio, a 390 y 1440 px de ancho.

## 8. Lo propio de cada app

Su identidad está en su `docs/diseno.md` y no cambia con esta guía:

- **CSE:** su identidad en blanco y negro, pendiente de decisión de Gonzalo.
- **Terrats:** paleta Carbón con Lexend; «Maestros», «Usuarios» y «Reportes» fijos abajo en el menú.
- **Core Arrebola:** IBM Plex Sans, los círculos de estado al estilo de Linear, verde en el granel y en el coste, fila activa en azul en Camiones, y guarda celda a celda, sin aviso al salir.
- **Control Center:** tema ámbar y su maqueta en IBM Plex Mono. Habla en primera persona de Gonzalo («Te envío un enlace»): es una excepción a PR2, porque es su web personal con los clientes.

## Contradicciones resueltas el 5 dic 2026

| Tema | Antes | Queda |
| --- | --- | --- |
| Altura de fila | 32, 36, 40 o 44 px, según el documento | 32 px en todas partes, también en el móvil |
| Ancho de columna | Fijo (TA1) o ensanchable (TA15) en la misma guía | Ancho de fábrica que la persona cambia, y se guarda por usuario |
| Qué hace una tabla | Compras lo hace todo; el resto de tablas, casi nada | Todas, lo de Compras más agrupar y ordenar por varias columnas |
| Unidad en una tabla | En la cabecera o en cada celda | En la cabecera |
| Lo que se pulsa en el móvil | 32, 40, 44 o 48 px | Botones y campos, 44 px (Apple); filas, 32 px |
| Botones en escritorio | 28 o 32 px | 32 px |
| Tamaños de letra | Cuatro escalas distintas, tres solo en Control Center | Máximo 4, mínimo 12, cada app los suyos; campos a 16 px en el móvil |
| Verde | Prohibido en una guía y usado en dos apps | Solo para «hecho» o «correcto», si la app lo usa |
| Avisos en la página | Gris sin filete, filete de color o ventana aparte | Fondo neutro, icono y texto, encima del contenido |
| Error al guardar una celda | En la fila, o en un aviso emergente | En la fila; el aviso emergente, solo para «Deshacer» |
| Botón de crear | «Nunca + Añadir», pero Control Center usa «Añadir» | «+ Nuevo…» para lo nuevo; «Añadir» para lo que ya existe |
| Voz | Tuteo, o primera persona en Control Center | Tuteo; Control Center, excepción anotada |
| Reintentar | «Reintentar» o «Volver a intentarlo» | «Reintentar» |
| Fechas | «el 14/10», o «Hoy, 09:40» | «Hoy, 09:40» y «21 oct» en actividad; «14/10» en tablas densas |
| Título del vacío | Con o sin punto | Sin punto |
| Dibujo en el vacío | Obligatorio, o solo si lo hay | Solo si la marca lo trae |
| Una o dos líneas por fila | Una, o dos en el móvil | Una, también en el móvil |
| Separadores | Prohibidos en una guía, usados en otra | Sin separadores: se agrupa con espacio |
| Atajos de una tecla | Libres, o con modificador | Con modificador o desactivables (WCAG) |
| Punto medio | Prohibido, pero usado en Control Center | Prohibido en la interfaz |
| Panel de detalle | 432, 460 o 480 px | 480 px; móvil a pantalla completa |
| Ancho de formulario | 640 o 672 px | 672 px |
| Barra superior | 48 o 52 px | 48 px |
| Barra de la fila seleccionada | Del color de foco, o del principal | Del color de foco de cada app |
| Tipos de letra y temas en Control Center | Su propia guía se contradice | Los de su maqueta final |
| Filtros vacíos | «Borrar filtros» o «Quitar filtros» | «Quitar filtros», como en Compras |

## Cómo se aplica

- **Nada de golpe.** Toda pantalla nueva y toda pantalla que se toque por otro motivo sigue esta guía. Las pantallas más usadas se pasan en GRL-840.
- **Excepciones.** Una regla solo se salta con excepción anotada en la PR con su código («incumple TA7 porque…»). Sin código no hay excepción.
- **No aplica.** Si una regla no aplica (una pantalla sin tablas), se dice en la PR con una línea de motivo.
- **Medidas** en píxeles CSS. «Escritorio» es 1440 px de ancho y «móvil», 390 px.
- **Comprobación automática:** la común del kit (GRL-827).

# Anexo A. Reglas con detalle

Para quien construye y para la revisión de PR. Cada regla se contesta con sí o no, con un número o con una prueba. Si una regla de aquí choca con la Parte 1, manda la Parte 1. El aspecto (colores, fondos, letra, logotipo e iconos propios) lo fija el `docs/diseno.md` de cada app.

- **Prioridad si dos reglas chocan.** 1) Decisiones de Gonzalo, 2) WCAG 2.2 AA, 3) IBM Carbon en escritorio y tablas densas, 4) Material Design 3 en móvil, 5) heurísticas de Nielsen como criterio de revisión. Si una decisión de Gonzalo rebaja WCAG AA, se cumple la decisión y se avisa en la PR.
- **Etiquetas.** [G] decisión de Gonzalo. [W] WCAG 2.2 AA (con su criterio). [C] Carbon. [M] Material 3. [N] Nielsen (con su número).
- **Marca.** Los colores de esta guía son papeles («acento», «peligro»), no valores.

## A1. Principios

- PR1 [N1] Toda acción da respuesta visible: el control reacciona al instante, algo que tarda más de 300 ms enseña carga y todo guardado dice su resultado.
- PR2 [N2] Textos en español de España, con tuteo y verbos claros («Crear pedido», «Tienes cambios sin guardar»). Sin códigos internos ni siglas del modelo en pantalla.
- PR3 [N3] Toda acción reversible ofrece «Deshacer». Todo panel, popover y diálogo tiene «Cerrar» o «Cancelar» visible y se cierra con Esc.
- PR4 [N4] Mismo componente, mismo aspecto y mismo sitio en todas las pantallas. Un solo nombre por concepto («pedido» no es «orden» en otra vista).
- PR5 [N5] Lo que no se puede deshacer pide confirmación (FO13); lo que se puede deshacer se hace y ofrece «Deshacer». Los campos limitan lo que aceptan (tipo, rango, formato) antes de dejar fallar.
- PR6 [N6] Reconocer antes que recordar: estados y tipos con icono y leyenda, filtros activos visibles como chips con «Quitar», nada depende de recordar un atajo.
- PR7 [N7] Atajos y paleta de comandos son un extra. Toda acción tiene un botón o un menú visible.
- PR8 [N8][G] Compacta: un botón primario por vista y el texto justo. Sin subtítulos que repiten el título, sin párrafos de explicación, sin tarjetas por elemento, sin datos repetidos y sin adornos. La ayuda, solo donde la gente se equivoca, y en una línea.
- PR9 [N9] Un error dice qué ha pasado y qué hacer, junto al campo, con icono y texto, no solo con color.
- PR10 [N10] Los vacíos y las primeras veces explican el siguiente paso con una frase y un botón.
- PR11 Una regla de esta guía solo se salta con excepción anotada (ver «Cómo se usa»).

## A2. Tipografía y números

- TI1 [W 1.4.4, 1.4.12] La página se usa con zoom al 200 % sin perder contenido ni función. Sin `maximum-scale` ni `user-scalable=no`. Ningún texto queda cortado por alturas fijas, salvo el truncado de TI12.
- TI2 Escala de 4 tamaños como máximo por app (la fija su guía de marca). Ningún texto baja de 12 px. Los textos de lectura (ayuda, errores, párrafos) miden 13 px o más.
- TI3 La jerarquía se marca con tamaño y peso, no con MAYÚSCULAS decorativas, ni con cursiva, ni solo con color.
- TI4 Un `h1` por vista, sin saltar niveles. Titulares sin pregunta y sin punto final. Párrafos de 75 caracteres como máximo por línea.
- TI5 [G] Toda cifra de tabla o panel lleva `font-variant-numeric: tabular-nums` y va alineada a la derecha. La cabecera de la columna va alineada igual.
- TI6 Formato `es-ES`: punto de millar siempre, también con 4 cifras («1.250»), coma decimal. Código: `Intl.NumberFormat("es-ES", { useGrouping: "always" })`.
- TI7 Unidad separada por espacio irrompible (U+00A0): «1.250,00 €», «6.500 kg», «10,6 %». En una tabla, la unidad va en la cabecera de la columna, no en cada celda.
- TI8 Mismo número de decimales dentro de una columna. Importes con céntimos y sin abreviar con «k» ni «M».
- TI9 Negativos con «−» (U+2212) delante. El rojo refuerza el signo, no lo sustituye.
- TI10 [G] Fechas en pantalla: en actividad y comentarios, «Hoy, 09:40», «Ayer, 17:12» y «21 oct»; en tablas con muchas fechas, «14/10». El año solo si no es el actual («21 oct 2025»). Con `date-fns` y `locale/es`. En campos y filtros, `dd/mm/aaaa`. Nunca ISO ni «Oct 14». Horas en 24 h («08:00»).
- TI11 Valores ausentes: celda vacía en blanco si el dato no se repite por herencia (TA11), «Sin dato» si falta y debería existir, «No aplica» si no corresponde. Nunca «—», «null» ni un «0» inventado.
- TI12 Texto cortado: una sola línea, con «…» (un carácter), el texto completo en tooltip accesible (IC4) y el nombre entero en el panel de detalle. Nunca partir una palabra ni saltar de línea dentro de una fila.
- TI13 Comillas «latinas». Sin exclamaciones, sin emojis y sin el punto medio (U+00B7). Sin «→» ni «✓» como texto: son iconos (IC7).

## A3. Espaciado y densidad

- ES1 Base de 4 px. Valores permitidos: 4, 8, 12, 16, 24, 32, 48. Sin valores sueltos tipo 5, 10 o 14.
- ES2 [G] Un elemento es una fila baja de 32 px (`h-8`), en tablas y listas, en escritorio y en el móvil (MO2), en una sola línea y sin huecos: sin subfilas, sin filas vacías, sin bloques en blanco entre elementos.
- ES3 [G][C] Controles en escritorio de 32 px de alto (botón, campo, selector, chip). Barra superior de 48 px. Una sola altura de fila por tabla.
- ES4 Entre columnas, 16 px como mínimo en escritorio y 8 px en móvil.
- ES5 Proximidad: 8 px entre elementos del mismo grupo, 16 a 24 px entre grupos. Margen lateral de la página: 24 px en escritorio y 16 px en móvil [M].
- ES6 [G] Sin líneas entre filas, sin guías verticales de jerarquía y sin sombras para separar. Se separa con espacio o con fondo. Única línea admitida: 1 px bajo la cabecera pegajosa.
- ES7 Sin tarjetas para cada elemento. Una tarjeta es para un bloque independiente.
- ES8 Panel de detalle lateral: 480 px, nunca menos de 320 px, empuja el contenido en vez de taparlo. Por debajo de 768 px ocupa la pantalla.
- ES9 Contenido de lectura (formularios, textos): 672 px de ancho máximo.

## A4. Tablas y jerarquías

- TA1 [C][G] Cada columna tiene un ancho de fábrica, como en Linear: la cabecera, el grupo, la fila y la fila hija usan la misma rejilla. La persona lo cambia (TA15) y se guarda por usuario.
- TA2 Orden fijo: expansor, código, icono de estado, texto principal, etiquetas, cifras, fecha, acciones. Una celda vacía conserva su hueco.
- TA3 [C] Texto y etiquetas a la izquierda. Números, importes y fechas a la derecha, con la cabecera alineada igual.
- TA4 Un dato por celda y por columna. Prohibido «Venta 2.380 Compra 1.480» en una celda.
- TA5 [C] Cabecera de tabla y de grupo en fondo gris suave, pegajosas, opacas (no se ve la fila que pasa por debajo) y apiladas (`top` = alto de la cabecera de encima). La cabecera de la pantalla también se queda arriba, y la fila de totales, abajo (TA27); en escritorio y en el móvil (Gonzalo, 5 dic 2026).
- TA6 [G] La jerarquía va en la misma tabla: los hijos debajo del padre, con las mismas columnas. Sin tablas ni paneles anidados. Máximo 3 niveles.
- TA7 [G] La jerarquía se marca solo con la sangría y los chevrones: 20 px por nivel, medidos sobre el primer elemento visible de la fila (chevron, icono o texto), iguales en todos los niveles y definidos en un solo sitio (`PASO_NIVEL`).
- TA8 [G] Chevron de 16 px a la izquierda. Las filas sin hijos llevan un hueco del ancho del chevron para que los iconos del mismo nivel queden alineados. Sin líneas verticales, sin puntos y sin conectores.
- TA9 El chevron abre y cierra solo su nivel. Zona pulsable de 32 x 32 px o más [C]. Nombre accesible «Ver líneas de PED-0042» o «Ocultar líneas de PED-0042», con `aria-expanded`.
- TA10 [G] El padre muestra la suma de sus hijos en las columnas numéricas, también plegado. Los porcentajes se recalculan (total entre total), no se promedian. Prueba: suma de hijos igual al valor del padre.
- TA11 [G] Los hijos no repiten datos heredados del padre (cliente, proveedor, fecha): celda vacía.
- TA12 [G] Una fila de desajuste (diferencia) va en gris con 0, con texto de contraste 4,5:1 o más. Con cualquier otra diferencia, aunque sea mínima, va en rojo con icono de aviso y con signo («+» si falta, «−» si sobra).
- TA13 [G] Columnas clave fijas y estrechas al desplazar en horizontal: código y la cifra clave se quedan pegadas a la izquierda (`position: sticky`), con fondo opaco que sigue al de la fila (hover, selección). La persona fija o suelta columnas desde el menú «Columnas» (chincheta); la primera (el código) va siempre fija y una columna fija no se puede ocultar. Máximo 3 columnas fijas, y a 390 px queda visible al menos una columna móvil entera.
- TA14 [W 2.4.11] Lo fijo no tapa el foco: `scroll-padding-left` y `scroll-padding-top` igualan al ancho y al alto de lo fijo.
- TA15 [G] Columnas ensanchables: asa en el borde derecho de la cabecera (12 px de ancho, alto de la cabecera). Mínimo 48 px y máximo 480 px. El ancho se guarda por persona y por tabla en la base (`preferencia_usuario`), con clave versionada. Doble clic restablece el ancho.
- TA16 [W 2.5.7] Alternativa sin arrastre: el asa es un `role="separator"` enfocable. Las flechas izquierda y derecha mueven 8 px (con Mayús, 32 px) e Intro restablece.
- TA17 [G] Fila seleccionada resaltada entera: todas las celdas, también las fijas, más una barra de 2 px a la izquierda y `aria-selected`. Hover más suave que la selección. El texto sobre la selección mantiene 4,5:1.
- TA18 Pulsar la fila abre el detalle. Los controles de dentro (chevron, menú, edición) no propagan el clic. Las acciones de fila están en un menú «…» con nombre «Acciones de PED-0042». El clic derecho usa la misma lista y nunca es el único camino.
- TA19 [W 1.3.1] Semántica real: `<table>` o `role="treegrid"` con `row`, `gridcell`, `columnheader`, `aria-level` por nivel, `aria-expanded` en los padres. Una rejilla de `div` sin roles no vale. Teclado: arriba y abajo mueven entre filas, derecha abre, izquierda cierra, Intro abre el detalle.
- TA20 [G] Agrupar por una columna, elegida por la persona y guardada por usuario. Cabecera con el chevron en la misma ranura que el expansor de fila, icono, nombre, contador en gris y sumatorios en las mismas columnas. Los grupos vacíos no se pintan. Si la tabla está ordenada por la columna del grupo, los grupos siguen ese orden (las fechas, por fecha); si no, de la A a la Z.
- TA21 Pantallas estrechas: se quitan columnas por un orden de prioridad escrito en el código (el primero en salir es el de menos valor). No se aprietan. Lo quitado va al panel de detalle.
- TA22 [G] Ordenar: clic en la cabecera (ascendente, descendente, sin orden). Por varias columnas: el menú «Ordenar» añade una segunda y una tercera; Mayús + clic en la cabecera es el atajo. El orden se guarda por usuario.
- TA23 [G] Filtro por columna según su tipo: texto (contiene), número e importe (desde y hasta), fecha (desde y hasta) y lista (una o varias opciones). Los filtros puestos van como chips que se quitan uno a uno, más «Quitar filtros» si hay alguno (PR6, MO9). Se guardan por usuario.
- TA24 Búsqueda de la tabla: un campo que filtra por los textos visibles de la fila. Se guarda por usuario.
- TA25 [G] Menú «Columnas»: una casilla por columna para mostrarla u ocultarla, en el orden de la tabla. A 390 px el botón enseña icono y cuenta, y su nombre sigue empezando por «Columnas».
- TA26 [G][W 2.5.7] Orden de las columnas: se arrastra la cabecera con ratón o lápiz (cerca del borde la tabla se desplaza sola). Con el dedo o con el teclado, «Subir» y «Bajar» en cada fila del menú «Columnas». Las fijas solo se mueven entre fijas.
- TA27 [G] Fila de totales fija al pie: suma o media ponderada donde tiene sentido, de lo filtrado. Fechas, textos y listas, nada. Sustituye a las franjas de totales de arriba.
- TA28 [G] El botón «Exportar» de la barra abre un menú con «Exportar CSV» y «Exportar a Excel». Los dos descargan lo que se ve: columnas visibles, en su orden, con los filtros, la búsqueda y el orden aplicados, y, si la tabla está agrupada, las filas grupo a grupo con la columna del grupo delante. El CSV, para Excel en español: UTF-8 con BOM, separado por punto y coma, coma decimal y fechas dd/mm/aaaa. El archivo se llama «<pantalla> aaaa-mm-dd». Sale en toda tabla sin que la app lo configure; la app solo lo quita con `exportable={false}` y lo anota.
- TA29 Una tabla que puede pasar de unos cientos de filas carga por partes (paginación o carga al desplazar, en el servidor), sin perder orden ni filtros.
- TA30 [G] «Restablecer columnas» (anchos, visibles, fijas y orden), al pie del menú «Columnas», y «Restablecer vista» (orden, filtros, búsqueda, grupos y filas abiertas), junto a los filtros. Cada uno sale solo si hay algo cambiado.
- TA31 [G] Todo lo que la persona cambia en una tabla se guarda por usuario en la base (`preferencia_usuario`), con una copia local solo para pintar al instante. Sin sesión, se recuerda en el navegador.

## A5. Formularios y edición

- FO1 [C] Una columna. Etiqueta encima del campo, ayuda debajo y error junto al campo, en ese orden.
- FO2 Toda etiqueta es visible y está enlazada (`for` e `id`). El placeholder no sustituye a la etiqueta ni lleva instrucciones esenciales. Un selector sin valor sigue llevando etiqueta visible.
- FO3 Si la mayoría de campos es obligatoria, se marcan los opcionales con «(opcional)». El campo obligatorio lleva `required`.
- FO4 Tipo y teclado correctos: `type`, `inputmode="decimal"` para cantidades, `autocomplete` en datos personales.
- FO5 [W 3.3.1, 3.3.3] Se valida al salir del campo o al enviar, no mientras se escribe. El error dice qué pasa y cómo arreglarlo («Escribe un número mayor que 0»), con icono, texto y color, `aria-invalid` y `aria-describedby`. No se borra lo escrito. Al enviar con errores, el foco va al primero.
- FO6 [W 3.3.7] No se pide otra vez lo que la persona ya ha dado: se preselecciona o se autocompleta.
- FO7 Campo de 32 px de alto en escritorio. En móvil, 44 px como mínimo y texto de 16 px (evita el zoom automático del navegador).
- FO8 Cambio importante (alta, textos, varios campos a la vez, dinero o terceros): botón «Guardar» explícito, desactivado hasta que haya cambios, que muestra «Guardando…» y luego «Guardado». Al salir con cambios: «Tienes cambios sin guardar».
- FO9 [G] Edición en la celda ligera: el valor sigue en su sitio con un subrayado fino de 2 px en el color de foco y un fondo suave. Sin marco, sin caja y sin cambio de alto ni de ancho. Un selector de lista no tiene borde hasta que se abre.
- FO10 [G] Teclado en la celda: Intro guarda, Tab guarda y pasa a la siguiente, Esc cancela, un clic fuera guarda. La celda se guarda al confirmar, sin botón (excepción a FO8, decidida por el dueño).
- FO11 [G][N3] Tras guardar una celda sale «Deshacer» durante 8 s o más (se pausa con el puntero o el foco encima). Si falla, la celda recupera su valor y su fila muestra «No se ha podido guardar. Se ha deshecho el cambio.» en una línea de 32 px.
- FO12 Una celda editable se nota: cursor de texto y subrayado al pasar y al enfocar. Nombre accesible «Editar kilos de PED-0042» y `aria-readonly="false"`.
- FO13 [G] Borrar pide confirmación en un diálogo. El título coincide con el botón («Borrar pedido»), dice qué se pierde y el foco empieza en «Cancelar». Tras borrar se ofrece «Deshacer» si se puede. Nada de «¿Seguro?» para lo reversible.

## A6. Botones y acciones

- BO1 Un primario por vista (con el acento). Secundario con borde. Terciario sin borde. Peligro en rojo, solo para borrar.
- BO2 Texto con verbo en infinitivo y objeto: «Crear pedido», «Guardar», «Quitar filtros». Nada de «Aceptar», «OK» ni «Enviar» a secas.
- BO3 [G] Los botones que crean dicen qué crean: «+ Nuevo pedido…», «+ Nueva línea…». Nunca «+ Añadir» ni «Nuevo» a secas. El «…» (un carácter) avisa de que se abre un formulario o un menú.
- BO4 Seis estados: normal, hover, foco, pulsado, cargando y desactivado. Cargando mantiene el texto, añade un indicador y solo se desactiva mientras envía. Un botón desactivado dice por qué, cerca o en un tooltip accesible.
- BO5 Alto de 32 px en escritorio y de 44 px como mínimo en móvil. Ancho mínimo de 64 px. Entre botones, 8 px como mínimo.
- BO6 [C] En diálogos y formularios, la acción principal va a la derecha y «Cancelar» a su izquierda. El peligro no queda junto al primario.
- BO7 Botón de solo icono: `aria-label`, tooltip y zona de 32 px (44 en móvil).
- BO8 [W 2.5.1, 2.5.7] Nada depende de hover, de clic derecho ni de arrastrar: cada acción tiene su botón.
- BO9 [G] Los avisos y anomalías salen en un pop-up abierto desde un indicador (icono y número) de la barra o de la fila. No van como banner entre filas. El pop-up lleva título, una lista (icono y texto), se cierra con Esc y devuelve el foco.
- BO10 Los toasts solo sirven para «Deshacer» y para errores. Nunca confirman lo que ya se ve.

## A7. Estados: carga, error y vacío

- ST1 Orden de pintado: carga, error, vacío, contenido. Cada vista con datos remotos implementa los cuatro.
- ST2 Carga: esqueleto estático con la forma de las filas (32 px) dentro de la vista, a partir de 300 ms. Sin spinner de pantalla completa. `aria-busy="true"` en la región.
- ST3 Error: icono, qué ha pasado, qué hacer y botón «Reintentar», con `role="alert"`. Si falla una recarga, se conservan los datos que ya había y se avisa. Sin códigos técnicos a la vista.
- ST4 Vacío de primer uso: título sin punto, una frase y el botón que crea («+ Nuevo pedido…»). Un dibujo solo si lo trae la marca.
- ST5 Vacío por filtro: «No hay pedidos con esos filtros» y el botón «Quitar filtros» dentro del propio vacío, con los filtros activos a la vista.
- ST6 Éxito, aviso y error llevan siempre icono y texto, además del color: éxito con check, aviso con triángulo, error con icono de error. El tono concreto sale de la guía de marca y cumple CO1 y CO2.
- ST7 [W 4.1.3] Los mensajes de estado se anuncian: éxito y «Deshacer» con `role="status"`, errores con `role="alert"`.
- ST8 Un estado de entidad (por confirmar, expedido…) se muestra con su icono, y su palabra está siempre accesible (IC5) y visible en el panel de detalle y en la leyenda.

## A8. Iconos

- IC1 [G] Un icono propio por tipo o por estado. El mapa vive en un solo archivo. Un icono significa una sola cosa en toda la app.
- IC2 Una sola familia y un solo grosor de trazo. Tamaño de 16 px (14 px como mínimo dentro de filas de 32 px).
- IC3 [W 1.4.11] Un icono con significado contrasta 3:1 o más con su fondo, también sobre hover y selección. Los estados se distinguen además por la forma, no solo por el color [W 1.4.1].
- IC4 [G][W 1.4.13] Tooltip con el nombre completo al pasar y al enfocar con teclado. Se puede pasar el puntero por encima, se cierra con Esc y no desaparece solo. `title` no basta como único mecanismo.
- IC5 Un icono con significado lleva `role="img"` y `aria-label`. Un `aria-label` en un `span` sin rol no vale. Un icono decorativo lleva `aria-hidden="true"`; los decorativos están vetados salvo que acompañen a un texto.
- IC6 En táctil no hay hover: el nombre está en el panel de detalle y en una leyenda accesible desde la vista («Ver leyenda»).
- IC7 Iconos de librería, nunca emojis ni caracteres sueltos («→», «✓», «✕»). Un botón con icono y texto lleva el icono delante.

## A9. Color y contraste

- CO1 [W 1.4.3] Texto de 4,5:1 o más. Texto grande (24 px, o 18,66 px en negrita) de 3:1 o más. Se mide sobre el fondo real: blanco, gris, hover y selección.
- CO2 [W 1.4.11] 3:1 o más para bordes de campos, iconos con significado, foco, asas, subrayado de edición y elementos de gráficos.
- CO3 [W 1.4.1] El color nunca es la única señal. Se añade texto, icono, signo o forma. Una fecha incumplida lleva su palabra o su icono además del fondo rojo. Un negativo lleva «−».
- CO4 Acento: solo para el botón primario (uno por vista), la selección, el foco y el elemento activo. Nunca como texto ni icono si no llega a 4,5:1 o 3:1. Para eso, la variante oscura.
- CO5 Rojo: solo para error, retraso y negativo. No sirve para etiquetas, categorías ni adornos.
- CO6 Texto sobre color: se usa el par de la marca (texto y fondo medidos juntos). Sin opacidad en el texto ni gris sobre color.
- CO7 Hover, selección, foco y desactivado se distinguen entre sí sin color: fondo suave, fondo con barra, anillo de 2 px y opacidad con cursor y motivo.
- CO8 Cada par texto y fondo nuevo se mide y se anota como comentario junto al token (contraste calculado).
- CO9 Una categoría (etiqueta, serie de gráfico) se distingue sin color: lleva texto corto, forma o patrón.
- CO10 Sin hex sueltos en componentes: los colores salen de variables del tema.

### Navegación de escritorio

- NA1 En el menú lateral izquierdo de escritorio, «Usuarios» y «Reportes» van siempre abajo del todo (después de las pantallas de trabajo y de «Más», si lo hay). No se colocan en medio del menú, ni dentro de «Más», ni como pestaña de otra pantalla. El botón «Reportar» no sustituye la entrada «Reportes».
- NA2 [G] Parte de arriba de cada pantalla (Gonzalo, 31 dic 2026), siempre con `CabeceraPantalla` del kit y en este orden:
  1. A la izquierda, las pestañas, con una sola forma (subrayada) y su número si hay algo pendiente; si la pantalla no tiene pestañas, su nombre. A la derecha, la «i» (leyenda y explicaciones), «Más acciones» y un solo botón principal, el último.
  2. Si hace falta, una línea del medio con lo propio de la pantalla, como contadores que filtran al pulsarlos. Una como mucho.
  3. La barra de la tabla: Buscar, Filtros, Ordenar, Agrupar, Columnas, Exportar y, si hace falta, «Ver» o el día.
  - Las casillas y los desplegables sueltos van en «Ver» o en «Filtros»; los totales, al pie de la tabla (TA27).
  - La pestaña abierta va en la dirección: recargar, volver atrás o mandar el enlace la conservan.
  - En el móvil, los botones van junto al nombre, y las pestañas y la línea del medio se deslizan de lado sin saltar de línea.

## A10. Móvil a 390 px

- MO1 [G] Objetivo táctil de 44 x 44 px o más (el área pulsable, aunque el icono mida 16 px) en botones, campos, selectores, pestañas, chips y enlaces sueltos. Entre objetivos, 8 px como mínimo.
- MO2 [G] Excepción en tablas y listas (Gonzalo, 5 dic 2026): la fila sigue en 32 px a 390 px. La fila entera es el objetivo (390 de ancho y 32 de alto, cumple [W 2.5.8]). Los controles dentro de la fila miden 32 de alto y 40 de ancho como mínimo y no se solapan. Fuera de tablas y listas rige MO1.
- MO3 [W 1.4.10] Sin desplazamiento horizontal de la página (`scrollWidth` de 390 o menos). Solo una tabla de datos puede desplazarse dentro de su contenedor.
- MO4 Margen lateral de 16 px. Ningún texto toca el borde de la pantalla.
- MO5 La columna de texto principal mide 110 px o más a 390 px. Si no cabe, se quitan columnas según TA21.
- MO6 [M] Navegación: hasta 5 destinos, barra inferior con icono y texto. Con más, botón «Menú» visible que abre la lista. El destino actual lleva `aria-current="page"`. Barra superior fija de 56 px como máximo.
- MO7 El detalle ocupa la pantalla con «Cerrar» visible arriba. El gesto o botón de atrás lo cierra (el estado vive en la URL).
- MO8 El campo enfocado no queda tapado por el teclado ni por barras fijas.
- MO9 Las barras de filtros ocupan un cuarto de la pantalla como máximo (211 px a 844 de alto). Si hay más, se pliegan tras «Filtros (N)» y los activos siguen a la vista como chips.
- MO10 Menús, pop-ups y diálogos caben en 390 px sin cortarse. Los diálogos largos hacen scroll por dentro y dejan sus botones a la vista.
- MO11 Funciona en vertical y en horizontal [W 1.3.4]. Nada exige hover, clic derecho ni arrastre.

## A11. Accesibilidad y teclado

- AC1 [W 2.1.1, 2.1.2] Todo se hace con teclado, en orden visual, sin trampas.
- AC2 [W 2.4.7][C] Foco visible en todo lo interactivo, filas con `tabindex="0"` incluidas: anillo de 2 px con contraste 3:1 o más frente al fondo contiguo. Ningún `outline: none` sin anillo propio.
- AC3 [W 2.4.11] Ningún elemento enfocado queda tapado por cabeceras fijas, columnas fijas, el panel o la barra de móvil.
- AC4 [W 2.5.8] Objetivo de 24 x 24 px como mínimo en cualquier control (chips «+N», cierres, asas). La referencia de la guía es 32 px en escritorio.
- AC5 Estructura: un `<main>`, un `h1`, `<nav aria-label>`, `lang="es"`, título de página único y enlace «Saltar al contenido».
- AC6 Todo control tiene nombre accesible. El nombre empieza por el texto visible [W 2.5.3]. Los botones de navegación se nombran con su objeto («Pedido anterior», no «Anterior»).
- AC7 Paneles y diálogos: al abrir, el foco pasa al panel. Al cerrar, vuelve al elemento que lo abrió. Esc cierra, salvo cuando se escribe en un campo. Un modal lleva `role="dialog"`, `aria-modal` y foco atrapado.
- AC8 Menús y popovers: rol correcto, `aria-expanded`, flechas para moverse, Esc y clic fuera cierran, y el foco vuelve a su sitio.
- AC9 [W 2.1.4] Un atajo lleva modificador o se puede desactivar, y nunca es el único camino.
- AC10 Sin animaciones salvo transiciones de color de 150 ms o menos. Se respeta `prefers-reduced-motion`. Nada parpadea.
- AC11 Pruebas automáticas en CI: `axe-core` sobre cada pantalla a 1440 y a 390 con cero violaciones, y un test de Playwright que recorre con Tab, comprueba el foco visible y cierra con Esc.
- AC12 Toda lista o tabla lleva un test de filas alineadas (mismo inicio de código y de título en todas las filas, a 1440 y a 390, con 1 px de tolerancia) y los de MO3 y TA10.

## A12. Lista de comprobación antes de pedir revisión

- [ ] Cada regla incumplida tiene su excepción anotada con ID en la PR (PR11).
- [ ] Textos en español de España, con tuteo, botones con verbo y objeto, sin punto medio, sin exclamaciones ni emojis (BO2, TI13).
- [ ] Cifras con `tabular-nums`, a la derecha, formato `es-ES` y negativos con «−» (TI5 a TI9).
- [ ] Fechas «Hoy, 09:40», «21 oct» o «14/10» en tablas, y ausentes «Sin dato» o «No aplica», nunca «—» (TI10, TI11).
- [ ] Filas de 32 px en una línea, también en el móvil, sin huecos, sin líneas entre filas ni guías verticales (ES2, ES6, TA8).
- [ ] Ancho de fábrica y misma rejilla en cabecera, grupo, fila e hija (TA1).
- [ ] La tabla ordena (también por varias columnas), filtra, busca, agrupa, fija, reordena, oculta columnas, suma al pie, exporta lo que se ve a CSV y a Excel, carga por partes y lo guarda por usuario (TA13, TA15, TA20, TA22 a TA31).
- [ ] Sangría de 20 px por nivel, chevron de 16 px y hueco en las filas sin hijos (TA7, TA8).
- [ ] El padre suma a sus hijos y los hijos no repiten datos heredados (TA10, TA11).
- [ ] Desajuste en gris con 0 y en rojo con icono y signo si no (TA12).
- [ ] Anchos de columna ensanchables, recordados por persona y con alternativa de teclado (TA15, TA16).
- [ ] Fila seleccionada resaltada entera con `aria-selected` (TA17).
- [ ] Formularios con etiqueta visible, error junto al campo y sin autoguardado en altas (FO2, FO5, FO8).
- [ ] Edición en celda con subrayado de 2 px, Intro y Esc, y «Deshacer» de 8 s (FO9 a FO11).
- [ ] Borrar con confirmación cuyo título coincide con el botón (FO13).
- [ ] La parte de arriba es la cabecera común: pestañas o nombre, «i», «Más acciones» y un botón principal (NA2).
- [ ] Compacta: un solo botón primario por vista, el texto justo y «+ Nuevo …» dice qué crea (PR8, BO1, BO3).
- [ ] Carga, error, vacío de primer uso y vacío por filtro resueltos (ST1 a ST5).
- [ ] Éxito, aviso y error con icono y texto, y el color nunca es la única señal (ST6, CO3).
- [ ] Iconos con rol, nombre, tooltip por foco y contraste 3:1 (IC3 a IC5).
- [ ] Contraste 4,5:1 en texto y 3:1 en componentes, medido sobre hover y selección (CO1, CO2).
- [ ] A 390 px: botones y campos de 44 px, filas de 32, sin scroll horizontal de página, texto principal de 110 px o más (MO1 a MO5).
- [ ] Foco visible de 2 px que no queda tapado, todo con teclado y `axe-core` a cero (AC2, AC3, AC11).
