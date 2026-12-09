#!/usr/bin/env bash
# Base común (GRL-927): la única entrada de los controles del kit en cada app.
# El archivo pegado en cada app (.github/workflows/base-comun.yml) solo descarga la app y el kit y llama aquí:
#   bash .kit-base/base/ci.sh base        -> control «Sigue la Base»
#   bash .kit-base/base/ci.sh seguridad   -> control «Seguridad»
# Qué corre en cada control se decide aquí, en el kit. Añadir o cambiar un paso no obliga a volver a pegar
# nada en las apps: basta con una PR al kit con el CI en verde.
# Se ejecuta desde la carpeta de la app; el kit está en la carpeta de este guion.
set -uo pipefail

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION_BUN="1.4.2"
CONTROLES="base seguridad"

uso() {
  echo "Uso: bash base/ci.sh <control>. Controles: $CONTROLES." >&2
}

instalar_bun() {
  if command -v bun >/dev/null 2>&1; then
    bun --version
    return 0
  fi
  local i
  for i in 1 2 3; do
    npm install -g "bun@$VERSION_BUN" && break
    echo "Reintento $i para instalar Bun"
    sleep 15
  done
  command -v bun >/dev/null 2>&1 || { echo "No se pudo instalar Bun." >&2; return 1; }
  bun --version
}

hay_bun() {
  command -v bun >/dev/null 2>&1
}

# Ejecuta un paso con su título y apunta si falla, sin parar los siguientes.
FALLOS=()
paso() {
  local titulo="$1"
  shift
  echo "::group::$titulo"
  "$@"
  local estado=$?
  echo "::endgroup::"
  if [ "$estado" -ne 0 ]; then
    echo "::error::$titulo: en rojo"
    FALLOS+=("$titulo")
  else
    echo "$titulo: en verde"
  fi
}

control="${1:-}"
case "$control" in
  base)
    paso "Instalar Bun" instalar_bun
    if hay_bun; then paso "Sigue la Base" bun "$KIT/scripts/base-comprobar.ts" .; fi
    ;;
  seguridad)
    paso "Instalar Bun" instalar_bun
    paso "Claves olvidadas" bash "$KIT/base/claves.sh"
    if hay_bun; then paso "Piezas de terceros con fallos conocidos" bash "$KIT/base/piezas.sh"; fi
    ;;
  "")
    uso
    exit 2
    ;;
  *)
    echo "Control desconocido: «$control»." >&2
    uso
    exit 2
    ;;
esac

if [ "${#FALLOS[@]}" -ne 0 ]; then
  printf 'En rojo: %s\n' "${FALLOS[@]}"
  exit 1
fi
echo "Todo en verde."
