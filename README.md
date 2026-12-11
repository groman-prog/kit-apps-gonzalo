# Kit de apps de Gonzalo

Componentes de React, shadcn/ui y Tailwind 4 con el estándar visual de las apps de Gonzalo Román: Lexend autoalojada, paleta Carbón y listas, tableros y paneles listos para una app de tareas.

## Tema

Carbón es el tema por defecto desde el 21 oct 2026. Los temas oliva y petróleo ya no existen.

Hub (customer-hub) y Casa (carloscanal) no se migran: siguen con el cielo y el ámbar que ya tienen. Si una de esas apps copia el `tokens.css` nuevo y quiere seguir igual:

1. Copia `plantillas/tema-anterior.css` a `src/styles/tema-anterior.css`, o instala el item `tema-anterior`.
2. Impórtalo en el CSS principal, justo después de `tokens.css`.
3. En el `<html>`, añade `data-tema="anterior"`.

Sin ese atributo, la app usa Carbón. Las apps nuevas no lo ponen.

## Probar la demo

```bash
bun install && bun run dev
```

La demo se abre en `http://127.0.0.1:5173` con 24 tareas de ejemplo. Usa Carbón.

## Instalar desde GitHub

Con el proyecto ya iniciado con shadcn (`radix` y el preset `nova`):

```bash
npx shadcn@latest add groman-prog/kit-apps-gonzalo/lista-agrupada
```

Para fijar esta versión:

```bash
npx shadcn@latest add groman-prog/kit-apps-gonzalo/lista-agrupada#v0.1.1
```

El kit entero:

```bash
npx shadcn@latest add groman-prog/kit-apps-gonzalo/kit-completo#v0.1.1
```

Después importa `src/styles/tokens.css` y `src/styles/fuentes.css` en tu CSS principal.

## Pruebas con sesión de mentira (GRL-929)

`kit-apps-gonzalo/e2e` deja recorrer y fotografiar las pantallas de dentro de una app en Playwright, sin cuenta de
prueba y sin tocar la base de verdad. Solo se usa en `e2e/`: «Sigue la Base» pone en rojo cualquier importación desde
`src/`, así que nunca llega a la app publicada.

```ts
import { capturar, entrarConSesionDeMentira, USUARIO_DE_MENTIRA } from "kit-apps-gonzalo/e2e"

test("Maestros, como administración", async ({ page }) => {
  const { registro } = await entrarConSesionDeMentira(page, {
    tablas: {
      user_roles: [{ id: "r1", user_id: USUARIO_DE_MENTIRA.id, role: "administracion" }],
      obra: [{ id: "o1", codigo: "OB-001", nombre: "Obra inventada" }],
    },
    rpc: { has_role: true },
  })
  await page.goto("/maestros")
  await capturar(page, "maestros") // capturas/maestros-390.png y capturas/maestros-1440.png
  expect(registro).toEqual([]) // lo que la app ha intentado escribir
})
```

- Pone una sesión inventada en el navegador y contesta a `/auth/v1`, `/rest/v1` (con filtros, orden y límite sobre
  las filas inventadas), `/rest/v1/rpc` y `/functions/v1`. Corta lo demás de Supabase, también el tiempo real.
- Reconoce Supabase por la ruta, en cualquier dominio de fuera de la app: no hace falta leer `.env`.
- No cubre lo que la app lee desde el servidor (funciones de servidor de TanStack): esas pantallas salen vacías o con
  error y necesitan su propia simulación.
- Para arrancar el servidor de desarrollo en el entorno de Claude: `--host 127.0.0.1` (no hay IPv6) y hasta 4 minutos
  la primera vez.

## Fallos de la app (GRL-929)

`kit-apps-gonzalo/fallos` apunta los fallos de la pantalla y del servidor con la función `apuntar_fallo` de la base
(GRL-828). Cada app tiene tres archivos de una línea que le pasan su cliente de Supabase; son comunes y los copia el
sincronizador (`src/lib/fallos.ts`, `fallos-captura.ts` y `fallos.server.ts`, en `base/comunes/fallos/`).

## Aviso de versión nueva (GRL-1003)

`kit-apps-gonzalo/version` avisa a quien tiene la app abierta de que se ha publicado una versión nueva:

```tsx
// src/routes/__root.tsx, una vez y fuera de los componentes
import { instalarRecargaPorTrozo } from "kit-apps-gonzalo/version"
instalarRecargaPorTrozo()

// En el marco de la parte con sesión
import { AvisoVersionNueva } from "kit-apps-gonzalo/version"
<AvisoVersionNueva />
```

- Pide la portada sin caché al abrir, cada 5 minutos con la pestaña a la vista y al volver a ella (como mucho, una vez
  por minuto). Compara las direcciones de los archivos de la app (`/assets/…`, con huella en el nombre) y el
  `data-commit-sha`, si lo hay. No hace falta generar nada al compilar ni tocar `vite.config.ts`.
- Si cambian, sale abajo un aviso fijo con «Recargar». No tapa el trabajo.
- Solo recarga sola si nadie ha tocado la app en 60 minutos y no hay nada a medias (un formulario que avisa al cerrar,
  un diálogo abierto o el cursor en un campo): así se ponen al día los ordenadores que se quedan encendidos.
  `recargarTrasInactividadMs={null}` lo apaga; `hayTrabajoAMedias` deja a la app decir si hay algo a medias.
- Si un trozo de la app no carga justo después de publicar, `instalarRecargaPorTrozo` recarga una sola vez (y no
  otra en 5 minutos). La pantalla de error de la app puede llamar a `recargarSiTrozoQueNoCarga(error)`.
- En el servidor de desarrollo no hay huella y nunca avisa.

## Lo común de las apps y las recetas de Claude

`base/comunes.json` dice qué archivos tienen que ser iguales en las cuatro apps: la guía, `.gitleaks.toml`, Dependabot,
los de fallos y las recetas de Claude (`.claude/skills/`: publicar, capturas de pantalla, base de datos y tanda). Se copian con
`bun .kit-base/scripts/base-sincronizar.ts .` y «Sigue la Base» avisa si una app se queda atrás. Un común recién
añadido lleva `"nuevo": true`: mientras falte en una app da aviso, no rojo.

## Probar un cambio del kit en las cuatro apps (GRL-930)

Antes de fusionar un cambio del paquete o de lo común:

```bash
bash scripts/probar-en-apps.sh            # las cuatro, carpetas hermanas del kit
bash scripts/probar-en-apps.sh --repos "terrats" --mantener
```

Saca una copia aparte de `main` de cada app (la app no se toca), le pone el kit de esta carpeta y lo común al día, y
pasa tipos, tests y build. Su resumen va en «## Prueba» de la PR. Lo que cambia en cada versión está en
[`CHANGELOG.md`](CHANGELOG.md). El manual de Gonzalo vive en Control Center (botón «Manual»; texto en `customer-hub/src/contenido/manual.md`).

## Fuentes

`shadcn build` lee los archivos como texto. Un `.woff2` se corrompe, así que el registry no los incluye. El item `fuentes` trae `scripts/generar-fuentes.py`. Ejecútalo en la raíz del proyecto para generar Lexend y Cifras GR en `public/fonts`.

## Comprobaciones

```bash
bun run lint
bun run comprobar:estilo
bun run typecheck
bun run test
bun run e2e
```
