---
name: tanda
description: Receta para llevar el mismo cambio a las cuatro apps de Gonzalo de una vez (CSE, Terrats, Core Arrebola y Control Center), con una PR por app, y para poner al día lo común del kit. Úsala cuando un arreglo o una pieza común afecta a más de una app.
---

# El mismo cambio en las cuatro apps (receta común, GRL-929)

1. **Clona las cuatro apps** junto al kit, en la misma carpeta: `cse-singular-stays`, `terrats`, `demo-cuadro-de-mando` y `customer-hub`.
2. **Lo común del kit** (guía, `.gitleaks.toml`, Dependabot, estas recetas…) se pone al día con:
   `bash ../kit-apps-gonzalo/scripts/tanda.sh --rama <rama> --titulo "GRL-…: lo común al día" --cuerpo cuerpo.md -- 'bun ../kit-apps-gonzalo/scripts/base-sincronizar.ts .'`
3. **Otro cambio:** la orden es cualquier guion que se ejecute dentro de cada app. Con `--pruebas` pasa `test`, `build` y el lint solo de lo cambiado.
4. **`--cuerpo`** es la descripción de la PR, con la ficha de la Base («Fixes GRL-…», «Revisión: …», ## Ficha, ## Prueba…).
   - El pie de los commits va en `TANDA_PIE`.
   - Usa la rama que te dé el entorno.
5. **La tanda salta la app** si su rama remota tiene trabajo sin fusionar o hay cambios sin guardar. Mira el resumen del final.
6. **Después, cada PR sigue su ciclo** (receta `publicar`). Lo que en una app necesita el sí de Gonzalo espera en esa app, sin frenar las demás.
7. **Si un archivo común usa una pieza del kit** (por ejemplo, `src/lib/fallos.ts` importa `kit-apps-gonzalo/fallos`), en la misma tanda pon al día la versión del kit en el `package.json` de la app (`"kit-apps-gonzalo": "github:groman-prog/kit-apps-gonzalo#<commit>"`) y `bun install`.
8. **Un archivo común se cambia en el kit**, nunca a mano en una app: «Sigue la Base» lo pone en rojo. Al cambiarlo, añade a `anteriores` en `base/comunes.json` la huella de la versión vieja (`sha256sum`), para que las apps salgan con aviso hasta la tanda. Un archivo común **nuevo** lleva `"nuevo": true` hasta que las cuatro apps lo tengan; después se quita.
