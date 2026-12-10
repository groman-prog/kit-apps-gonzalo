---
name: agente-nuevo
description: Receta para crear o cambiar un agente de IA en una app de Gonzalo con la pieza común kit-apps-gonzalo/agentes, gobernado desde Control Center. Úsala antes de escribir cualquier llamada a la IA en una app.
---

# Crear un agente de IA (receta común de las apps, GRL-998)

Todos los agentes de IA se crean así: con `kit-apps-gonzalo/agentes` y gobernados desde Control Center. Nunca se llama a la IA a mano. La guía completa está en el kit, en `docs/agentes.md`.

Cada agente nuevo necesita el sí de Gonzalo. También lo necesitan un tipo nuevo, la autonomía «actúa solo», un modelo nuevo, los precios y topes de partida, la primera vez que se usa la clave de escritura en una app y los datos reales. Si falta alguno, apúntalo en «Pendiente de ti» y sigue con lo demás.

1. **Primer agente de la app:** copia del molde del kit, cada una con su nombre de archivo, su deshacer y sus pruebas:
   - las migraciones `…_agentes.sql` y `…_agentes_configurar.sql`;
   - la función `agentes-control-center`, con `verify_jwt = false` en `supabase/config.toml` y el secreto `CONTROL_CENTER_WRITE_SECRET`;
   - un archivo de servidor con `crearAgentes`.
   Sigue la receta `base-de-datos`.
2. **Define el agente** en `src/lib/` con `definirAgente`:
   - `clave` y un tipo de `TIPOS`;
   - texto base, `herramienta` y `mensaje`;
   - un `validar` que cruce por código, nunca por nombre;
   - un `rastro` sin datos personales;
   - `autonomias` y `porDefecto`.
   Con sus pruebas, sin llamar a la IA de verdad.
3. **Siembra su fila** en `agente_config` con una migración aditiva:
   - un modelo permitido en Control Center (`modelos_ia`);
   - la autonomía «propone»;
   - los topes y los precios del modelo, en millonésimas de crédito;
   - `version` en 0.
4. **Llámalo solo desde el servidor** con `ejecutar`, y apunta lo que se decidió con `registrarDecision`. La pantalla dice en llano cada resultado: `parada`, `fallo` o `no_valida`.
5. **Reglas que no se saltan:**
   - nunca envía nada a nadie;
   - nada en la nómina ni en un contrato sin una persona;
   - los datos van marcados como datos;
   - `LOVABLE_API_KEY`, solo en el servidor;
   - solo modelos con retención cero.
6. **Publica** con la receta `publicar` y pide a Lovable que despliegue las funciones. Comprueba que `agentes-control-center` sin clave responde 401 y que el agente sale en la vista Agentes de Control Center.
