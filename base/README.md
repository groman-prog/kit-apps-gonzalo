# Base común: controles automáticos (GRL-827)

Los controles que comprueban que las cuatro apps siguen la Base. Viven aquí, en el kit, y cada app los
descarga con la etiqueta `v1` desde su archivo `.github/workflows/base-comun.yml`
(plantilla: `plantillas/base/base-comun.yml`). Corren en cada PR, en cada cambio que llega a `main`,
también los de Lovable, y cada día.

| Paso | Qué comprueba |
| --- | --- |
| Sigue la Base | `scripts/base-comprobar.ts`: el bloque BASE de `AGENTS.md` es el vigente (`base/bloque-base.md`) y no hay `alert`, `confirm` ni `prompt` en `src`. |
| Claves olvidadas | `base/claves.sh`: gitleaks en todo el historial, con el `.gitleaks.toml` de la app. |
| Piezas de terceros con fallos conocidos | `base/piezas.sh`: `bun audit`; rojo solo si hay un fallo crítico en lo que va a la app publicada. |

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

- Se cambia aquí, con PR y CI en verde, y se mueve la etiqueta `v1`: llega solo a las cuatro apps.
- El bloque BASE se cambia en `base/bloque-base.md` y en las cuatro apps a la vez; si sube de versión (`v2`), también en el conocimiento del workspace de Lovable.
- Un cambio que rompería las apps (otra forma del archivo de cada app) va con una etiqueta nueva (`v2`) y se pega de nuevo.
- Las reglas de la tabla, el formulario, el formato y la IA se añadirán cuando existan esas piezas del kit.
