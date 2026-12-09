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
| Sigue la Base (base) | `scripts/base-comprobar.ts`: el bloque BASE de `AGENTS.md` es el vigente (`base/bloque-base.md`) y no hay `alert`, `confirm` ni `prompt` en `src`. |
| Claves olvidadas (seguridad) | `base/claves.sh`: gitleaks en todo el historial, con el `.gitleaks.toml` de la app. |
| Piezas de terceros con fallos conocidos (seguridad) | `base/piezas.sh`: `bun audit`; rojo solo si hay un fallo crítico en lo que va a la app publicada. |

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
- El bloque BASE se cambia en `base/bloque-base.md` y en las cuatro apps a la vez; si sube de versión (`v2`), también en el conocimiento del workspace de Lovable.
- Al subir de versión, la anterior se guarda en `base/bloque-base-anterior.md` y «Sigue la Base» la admite, igual letra a letra y con un aviso, hasta `BASE_ANTERIOR_HASTA` (`scripts/base-comprobar.ts`). Así una app que aún no se puede tocar no se pone en rojo mientras las demás se ponen al día. Vigente: v2 (hoja «Qué necesita tu sí», aprobada por Gonzalo el 9 dic 2026); la v1 se admite hasta el 31 dic 2026.
- Añadir, quitar o cambiar un paso de un control se hace en `base/ci.sh` y no obliga a pegar nada en las apps.
- Solo un control con nombre nuevo (además de «Sigue la Base» y «Seguridad») o un permiso nuevo obligaría a pegar otra vez el archivo en las cuatro. Antes de proponerlo, mira si cabe como paso de uno de los dos.
- Las reglas de la tabla, el formulario, el formato y la IA se añadirán cuando existan esas piezas del kit.
