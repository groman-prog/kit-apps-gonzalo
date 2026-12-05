#!/usr/bin/env bash
# Base común (GRL-821 y GRL-827): piezas de terceros con fallos conocidos. Se ejecuta desde la carpeta de la app.
set -euo pipefail
echo "Informe completo, también de las herramientas de desarrollo (solo informa):"
bun audit || true
echo
echo "Rojo solo si hay un fallo crítico en lo que va a la app publicada:"
bun audit --prod --audit-level=critical
