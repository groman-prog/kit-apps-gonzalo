#!/usr/bin/env bash
# Lint solo de lo cambiado (GRL-929): pasa eslint por los archivos de código que esta rama cambia frente a
# origin/main (y los que aún no están guardados). Así un aviso viejo de otro archivo no tapa uno nuevo.
#   bash <kit>/scripts/lint-cambiado.sh            (desde la carpeta de la app)
set -uo pipefail

base="$(git merge-base origin/main HEAD 2>/dev/null || echo origin/main)"
mapfile -t archivos < <(
  { git diff --name-only --diff-filter=ACMR "$base"; git ls-files --others --exclude-standard; } |
    grep -E '\.(ts|tsx|js|jsx|mjs|cjs)$' | grep -vE '(^|/)(routeTree\.gen\.ts|node_modules/)' | sort -u |
    while read -r f; do [ -f "$f" ] && echo "$f"; done
)
if [ "${#archivos[@]}" -eq 0 ]; then
  echo "Lint de lo cambiado: no hay archivos de código cambiados."
  exit 0
fi
echo "Lint de lo cambiado: ${#archivos[@]} archivo(s)."
bunx eslint --no-warn-ignored "${archivos[@]}"
