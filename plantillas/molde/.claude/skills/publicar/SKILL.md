---
name: publicar
description: Receta para fusionar y publicar un cambio terminado en una app de Gonzalo con el conector de Lovable, y comprobarlo en producción solo leyendo. Úsala cuando una PR tiene el CI en verde y no necesita el sí de Gonzalo.
---

# Publicar (receta común de las apps, GRL-929)

Los datos de cada app (proyecto de Lovable, dirección publicada, proyecto de Linear) están en la sección «Ciclo completo de Claude con el conector de Lovable» de su `AGENTS.md`. Lo que necesita el sí de Gonzalo está en la hoja «Qué necesita el sí de Gonzalo»: si toca algo de esa lista, para y apúntalo en «Pendiente de ti».

1. **Antes de fusionar**
   - Trae `main` a la rama con un merge, nunca con rebase. Si la rama remota solo tiene historia ya fusionada, usa `git merge -s ours`.
   - Pasa `bun run test`, `bun run build` y `bun run lint`.
   - Sube la rama.
2. **CI en verde.** Mira los check-runs de la cabeza con `?per_page=100`. Son obligatorios «Tipos, tests y build», «Seguridad» y «Sigue la Base». «Migraciones y RLS» solo corre si hay SQL.
3. **Autorrevisión.** Deja un comentario en la PR, «Autorrevisión de Claude: …», que termine con el pie de Claude Code.
4. **Fusionar.**
   - `gh api -X POST repos/<dueño>/<repo>/pulls/<n>/ccr/ready_for_review`
   - `gh api -X PUT repos/<dueño>/<repo>/pulls/<n>/merge -f merge_method=squash -f sha=<cabeza revisada>`
   - Nunca con `--admin`.
5. **Migraciones aditivas.** Si hay, aplícalas ya fusionadas con `query_database` y verifícalas leyendo (ver la receta `base-de-datos`).
6. **Publicar.**
   - Antes, mira que no haya en Linear un «Claude · PUBLICANDO» de menos de 20 minutos sin cerrar.
   - Escribe «Claude · PUBLICANDO» en la tarea y lanza `deploy_project`, solo en el proyecto de esa app.
   - Si pide una aprobación en pantalla y nadie contesta, deja «Claude · LISTO PARA PUBLICAR».
   - **Funciones de servidor aparte.** `deploy_project` publica la web, pero no vuelve a desplegar las funciones de servidor (Edge Functions). Si la PR cambia algo en `supabase/functions/` (también en `_shared/`, que usan varias), mira cuáles cambian con `git diff --name-only <commit anterior>..<commit nuevo> -- supabase/functions`. Después pide al agente de Lovable con `send_message` que despliegue esas funciones tal como están en `main`, sin cambiar archivos, secretos ni la base. Al terminar, mira que `main` no haya cambiado (GRL-963).
7. **Comprobar solo leyendo.** Nunca inicies sesión ni escribas en producción.
   - `curl -sL --compressed <dirección> | grep -ao 'data-commit-sha="[^"]*"'`: tiene que ser el último commit de `main`.
   - La portada tiene que dar 200, y los textos nuevos tienen que estar en el HTML o en `/assets`.
   - Las rutas públicas de servidor, sin clave, tienen que dar 401.
   - Si se desplegó una función de servidor, comprueba que responde con lo nuevo. Si solo se ve con sesión, pide a Gonzalo que lo mire y dilo en el informe.
   - Si a los 15 minutos no lleva el commit nuevo, inténtalo una vez más.
8. **Avisar a Lovi si cambia lo que ve (GRL-1025).** Si la PR toca lo que usan los bots en Control Center (`supabase/functions/mcp`, `avisar-lovi`, `resumen-apps`, `sincronizar-reportes`, `ultimas-prs` o `docs/mcp.md`), avísale con la receta `consultar-bot` («Avisar a Lovi de un cambio que ve»). No hace falta esperar su respuesta para cerrar; cita la consulta en el informe.
9. **Cerrar.** Escribe «Claude · PUBLICADO» con lo comprobado y pasa la tarea a «Done». Si algo no cuadra, «Claude · FALLO» y avisa a Gonzalo en llano.
