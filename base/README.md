# Base común: controles automáticos (GRL-827)

Los controles que comprueban que las cuatro apps siguen la Base. Viven aquí, en el kit, y cada app los
descarga de la rama `main` desde su archivo `.github/workflows/base-comun.yml`
(plantilla: `plantillas/base/base-comun.yml`). Corren en cada PR, en cada cambio que llega a `main`,
también los de Lovable, y cada día.

Desde GRL-927, el archivo de cada app no decide nada: solo llama a `base/ci.sh base` y a `base/ci.sh seguridad`.
Qué pasos corre cada control se decide en `base/ci.sh`. Así, el archivo se pega una sola vez.

Son dos controles con nombre fijo, «Sigue la Base» y «Seguridad». El panel «Estado de las apps» de Control Center los lee por su nombre: no se cambian sin cambiar también el panel.

| Paso (control) | Qué comprueba |
| --- | --- |
| Sigue la Base (base) | `scripts/base-comprobar.ts`: el bloque BASE de `AGENTS.md` es el vigente (`base/bloque-base.md`), no hay `alert`, `confirm` ni `prompt` en `src` y lo común está al día (abajo). |
| Claves olvidadas (seguridad) | `base/claves.sh`: gitleaks en todo el historial, con el `.gitleaks.toml` de la app. |
| Piezas de terceros con fallos conocidos (seguridad) | `base/piezas.sh`: `bun audit`; rojo solo si hay un fallo crítico en lo que va a la app publicada. |

## Lo común se copia solo (GRL-929)

Los archivos que tienen que ser iguales en las cuatro apps viven en el kit y se listan en `base/comunes.json`
(ruta en la app, ruta en el kit y huellas de las versiones anteriores). Hoy: `docs/guia.md`, `.gitleaks.toml`,
`.github/dependabot.yml`, los fallos (`src/lib/fallos*.ts`), las recetas de Claude (`.claude/skills/`) y, desde GRL-1026,
`docs/estandar-construccion.md`, `docs/datos-confirmados-comunes.md` y los workflows de los agentes.

## Las reglas, en un solo sitio (GRL-1026)

Las reglas de los agentes están en el bloque BASE de `AGENTS.md` y en lo común de esta lista; en ningún otro sitio.

- **Estándar de construcción** (`base/comunes/docs/estandar-construccion.md`): igual en todas las apps.
- **Datos confirmados:** lo que vale para todas las apps está en `docs/datos-confirmados-comunes.md` (común); cada
  `docs/datos-confirmados.md` guarda solo lo propio de su app.
- **Workflows de los agentes** (`base/comunes/workflows/`: `claude-code.yml`, `claude-opus.yml`, `claude-fable.yml` y
  `aviso-fin-claude.yml`): no llevan reglas, solo «lee AGENTS.md». El de Playwright solo se instala si la app tiene
  `e2e/comprobar.spec.ts`.
- **Un solo aviso de fin:** `aviso-fin-claude.yml` pasa la tarea GRL a «In review» con un comentario en Linear; si la PR
  o el issue no citan tarea, comenta en GitHub. Ya no hay comentario para Lovi, ni PR de avisos, ni webhook.
- **`avisar-lovi.yml` se retira:** Lovi ya no revisa las PR (Base v3). Se borra de cada app cuando se pegan los workflows.
- **Los workflows los pega Gonzalo:** desde el entorno de Claude no se puede subir a `.github/workflows/`. Las versiones
  que había en cada app están en `anteriores`, así que «Sigue la Base» da aviso, no rojo, hasta que se peguen. Cuando
  estén pegados en todas, se pueden vaciar esas huellas.

- **Copiar a una app:** `bun <kit>/scripts/base-sincronizar.ts <carpeta de la app>`. Solo escribe lo que no está igual.
- **Qué mira «Sigue la Base»:** igual que el kit, en orden; igual que una versión anterior del kit, aviso (la app se ha
  quedado atrás, no se pone en rojo); distinto de todas o que falta, rojo (alguien lo ha cambiado a mano en la app).
- **Cambiar un archivo común:** se cambia en el kit y se añade a `anteriores` la huella (sha256) de la versión que se
  sustituye: `sha256sum <archivo>` antes del cambio. Así las apps salen con aviso hasta la tanda, no en rojo. Una prueba
  comprueba que la huella actual no está entre las anteriores.
- **Añadir un archivo común:** copia del archivo al kit (`base/comunes/` si no es de la demo), línea en
  `base/comunes.json` y una tanda que lo lleve a las cuatro. Antes, comprueba que es igual en las cuatro o que
  igualarlo no cambia nada que una app necesite (por eso `scripts/probar-migraciones.sh` y la plantilla de PR aún no
  están: cada app tiene la suya).

## El mismo cambio en las cuatro apps (GRL-929)

`bash scripts/tanda.sh --rama <rama> --titulo "<título>" --cuerpo <archivo.md> [--pruebas] -- <orden>`

Para cada app (carpetas hermanas del kit): trae `main`, pone la rama encima, ejecuta la orden dentro de la app, y si
algo cambia hace commit, push y una PR en borrador. Con `--pruebas` pasa `bun run test`, `bun run build` y el lint solo
de lo cambiado (`scripts/lint-cambiado.sh`). Salta la app si la rama remota tiene trabajo sin fusionar o hay cambios
sin guardar. Nunca empuja a `main` ni fuerza. Ejemplo, poner lo común al día:

```bash
bash scripts/tanda.sh --rama claude/comunes --titulo "GRL-929: lo común al día" --cuerpo /tmp/cuerpo.md \
  -- 'bun ../kit-apps-gonzalo/scripts/base-sincronizar.ts .'
```

## Excepciones que caducan

Si una app necesita algo distinto, Gonzalo lo aprueba y se apunta en `base.excepciones.json`, en la raíz de la app:

```json
{
  "excepciones": [
    {
      "regla": "sin-dialogos-del-navegador",
      "archivo": "src/ruta/al/archivo.tsx",
      "motivo": "Por qué esta app necesita algo distinto.",
      "aprobada_por": "Gonzalo, 2026-12-05",
      "caduca": "2027-01-31"
    }
  ]
}
```

- Vale hasta el día de `caduca`, incluido. El día siguiente, el control sale en rojo.
- Una excepción que ya no hace falta sale como aviso, sin poner el control en rojo.
- La regla `excepciones` no admite excepción.

## Cambiar un control

- Se cambia aquí, con PR y CI en verde: en cuanto llega a `main`, llega solo a las cuatro apps.
- Por qué `main` y no una etiqueta: desde el entorno de Claude no se pueden subir etiquetas, y una etiqueta que se mueve obligaría a Gonzalo a moverla en cada cambio.
- El bloque BASE se cambia en `base/bloque-base.md` y en las cuatro apps a la vez; si sube de versión (`v4`), también en el conocimiento del workspace de Lovable.
- Al subir de versión, la anterior se guarda en `base/bloque-base-anterior.md` y «Sigue la Base» la admite, igual letra a letra y con un aviso, hasta `BASE_ANTERIOR_HASTA` (`scripts/base-comprobar.ts`). Así una app que aún no se puede tocar no se pone en rojo mientras las demás se ponen al día. Vigente: v4 (las reglas en un solo sitio, GRL-1026, sí de Gonzalo del 13 dic 2026); la v3 se admite hasta el 15 ene 2027.
- Añadir, quitar o cambiar un paso de un control se hace en `base/ci.sh` y no obliga a pegar nada en las apps.
- Solo un control con nombre nuevo (además de «Sigue la Base» y «Seguridad») o un permiso nuevo obligaría a pegar otra vez el archivo en las cuatro. Antes de proponerlo, mira si cabe como paso de uno de los dos.
- Las reglas de la tabla, el formulario, el formato y la IA se añadirán cuando existan esas piezas del kit.
