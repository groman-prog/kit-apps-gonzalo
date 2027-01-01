---
name: agente-nuevo
description: Receta para crear o cambiar un agente de IA en una app de Gonzalo con la pieza común kit-apps-gonzalo/agentes, gobernado desde Control Center. Úsala antes de escribir cualquier llamada a la IA en una app.
---

# Crear un agente de IA (receta común de las apps, GRL-998, GRL-1012 y GRL-1089)

Todos los agentes de IA se crean así: con `kit-apps-gonzalo/agentes` y gobernados desde Control Center. Nunca se llama a la IA a mano. La guía completa está en el kit, en `docs/agentes.md`.

Cada agente nuevo necesita el sí de Gonzalo. También lo necesitan un tipo nuevo, la autonomía «actúa solo», un modelo nuevo, los precios y topes de partida, la primera vez que se usa la clave de escritura en una app y los datos reales. Si falta alguno, apúntalo en «Pendiente de ti» y sigue con lo demás.

0. **Ficha de alta, antes de programar:** rellénala con Gonzalo con la plantilla del kit
   `plantillas/agente-nuevo/ficha-de-alta.md`: qué hace, qué es un acierto, dónde vive, qué se puede corregir,
   modelo, autonomía y topes, la prueba antes de encenderlo y los síes. Va en la tarea de Linear.
1. **Primer agente de la app:** copia del molde del kit, cada una con su nombre de archivo, su deshacer y sus pruebas:
   - las migraciones `…_agentes.sql`, `…_agentes_configurar.sql`, `…_agentes_exito.sql`, `…_agentes_consumo.sql` y
     `…_agentes_aprendizaje.sql`;
   - la función `agentes-control-center`, con `verify_jwt = false` en `supabase/config.toml` y el secreto `CONTROL_CENTER_WRITE_SECRET`;
   - un archivo de servidor con `crearAgentes`.
   Sigue la receta `base-de-datos`.
2. **Define el agente** en `src/lib/` con `definirAgente`:
   - `clave` y un tipo de `TIPOS`;
   - texto base, `herramienta` y `mensaje`;
   - un `validar` que cruce por código, nunca por nombre;
   - un `rastro` sin datos personales;
   - `exito`: qué es un acierto y qué campos se pueden corregir (de la ficha de alta);
   - `autonomias` y `porDefecto`.
   Con sus pruebas, sin llamar a la IA de verdad.
   - **La prueba con la IA de verdad no se puede hacer desde el entorno de Claude:** no llega a la pasarela de Lovable. No lo intentes por otro camino. Prepara los casos con datos inventados y, con el sí de Gonzalo (gasta créditos), pide al asistente de Lovable con `send_message` que los pase sin cambiar archivos, secretos ni la base. Al acabar, mira que `main` no haya cambiado y apunta los aciertos en la tarea (así se hizo en terrats PR 217). Sin ese sí, apúntalo en «Pendiente de ti» y pon «Falta: la prueba con la IA de verdad».
3. **Siembra su fila** en `agente_config` con una migración aditiva:
   - `que_es_acierto`, el mismo texto que `exito.queEsUnAcierto`;
   - un modelo permitido en Control Center (`modelos_ia`);
   - la autonomía «propone»;
   - los topes y los precios del modelo, en millonésimas de crédito;
   - `version` en 0.
4. **Llámalo solo desde el servidor** con `ejecutar`. La pantalla dice en llano cada resultado: `parada`, `fallo` o `no_valida`.
5. **Mide cada propuesta:** en la pantalla donde se revisa, pon `ComentarPropuesta` (`kit-apps-gonzalo/agentes-pantalla`) con `pedir` a verdadero en cuanto la persona corrige o rechaza (se abre solo y pregunta qué estaba mal, sin obligar), y apunta lo que se decidió con `registrarDecision(…, medida)`, siempre con la persona que decide en `quien`:
   - `resultado`: `acierto`, `corregida` o `rechazada` (`compararPropuesta` lo calcula campo a campo);
   - `camposCorregidos` y `valorFinal` (cómo quedaron esos campos, sin datos personales; `compararPropuesta` también lo da), y `aciertos` y `total` si la propuesta tiene varias filas;
   - `comentario`, si lo hay;
   - lo que confirme después la app, como otra decisión con `etapa: "despues"`.
6. **Reglas que no se saltan:**
   - nunca envía nada a nadie;
   - nada en la nómina ni en un contrato sin una persona;
   - los datos van marcados como datos;
   - `LOVABLE_API_KEY`, solo en el servidor;
   - solo modelos con retención cero.
7. **Publica** con la receta `publicar` y pide a Lovable que despliegue las funciones. Comprueba que `agentes-control-center` sin clave responde 401 y que el agente sale en la vista Agentes de Control Center, con su bloque «Éxito».
