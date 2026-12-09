# kit-apps-gonzalo: instrucciones para agentes

Kit de componentes React + shadcn/ui + Tailwind 4 con el estándar visual y de uso de Gonzalo Román. Se distribuye como registry de shadcn en GitHub.

## Reglas
- Cumple docs/guia.md (cómo se usa: común a todas las apps, GRL-838) y docs/diseno.md (identidad por defecto, Carbón). Ante la duda, quita. docs/guia.md se cambia aquí y se copia igual a cada app.
- Los componentes viven en registry/kit/. La demo (src/) solo los usa: no reimplementes en la demo lo que es del kit.
- Solo tokens semánticos de src/styles/tokens.css. Nada de hex, paleta de Tailwind, sombras, degradados, otras fuentes ni el carácter de punto medio.
- El tema por defecto es Carbón. No existen oliva ni petróleo. El tema «anterior» (cielo y ámbar) solo lo piden Hub y Casa, con data-tema="anterior".
- Todo se puede hacer con controles visibles. Los atajos son un extra y no se testean como criterio.
- Cambio menor (propiedad con lista cerrada): al instante, con toast de Deshacer. Cambio importante (textos, altas, varios campos): botón Guardar y aviso de cambios sin guardar. Solo se confirma al borrar.
- Textos en español de España, verbo + objeto, sin exclamaciones ni emojis. «Tarea», «responsable».

## Antes de abrir o actualizar un PR
bun run lint && bun run comprobar:estilo && bun run typecheck && bun run test && bun run build && bun run registry:build && bun run e2e && bun run capturas

Si el PR cambia el paquete (`paquete/`) o lo común (`base/comunes/`, `docs/guia.md`), además `bash scripts/probar-en-apps.sh` (las cuatro apps con este kit, sin subir nada) y una línea en `CHANGELOG.md` (GRL-930).

## Flujo
- Rama propia y PR contra main. Nunca push a main ni --force. No fusiones tú.
- Excepción (Gonzalo, 5 dic 2026): en el proyecto «Base común de las apps» (P-GRL-16) de Linear, Claude fusiona sus PR del kit con el CI en verde y les pone la etiqueta de versión (`vX.Y.Z`).
- Un PR se aprueba cuando la CI y los tests están en verde y cumple docs/guia.md y docs/diseno.md. No hay revisión visual por PR (la de Monipenny fue única, en el primer PR).
- PR corto: qué cambia y criterios cumplidos.

## Datos confirmados

- Al empezar, lee `docs/datos-confirmados.md`; al acabar, actualízalo en la misma PR. Solo se apunta lo que se ha comprobado tres veces, con la fecha en cada línea.
