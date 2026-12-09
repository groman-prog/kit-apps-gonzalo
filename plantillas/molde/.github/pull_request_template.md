## Ficha

<!-- Rellénala antes que nada, en 5 líneas. Si tocas una zona delicada, la primera línea de la descripción es «Toca zona delicada: …». -->

- **Qué toca (pantallas o archivos):**
- **SQL o RLS:** no / sí (cuál). Si hay SQL o RLS, el nivel es 1. Si es de acceso o permisos, o borra o reescribe datos, necesita el sí de Gonzalo; si es aditivo, sigue el ciclo con copia previa y deshacer.
- **Riesgo:** bajo / medio / alto
- **Nivel:** 0 (sin efecto visible: se fusiona y publica sin el ok de Gonzalo si CI y build están en verde) / 1 (visible: con capturas se fusiona y publica sin sí; sin capturas espera a que Gonzalo lo vea)
- **Capturas 390 y 1440:** adjuntas en «## Prueba» si es visible / no aplica si es nivel 0

## Prueba

- Tests:
- Build:
- `npm run comprobar` (si no existe o no se puede ejecutar, dilo aquí y qué queda sin ver):
- Criterios de la tarea, cada uno con sí o no:

## Revisión automática

Qué encontraste en la segunda pasada del diff y qué corregiste, o «sin hallazgos».

Lo que me costó:
