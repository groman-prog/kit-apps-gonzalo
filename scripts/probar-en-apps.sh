#!/usr/bin/env bash
# Probar en las apps (GRL-930): antes de fusionar un cambio del kit, comprueba que las cuatro apps siguen
# pasando tipos, tests y build con el kit tal como está en esta carpeta (sin subir nada).
#   bash scripts/probar-en-apps.sh [--repos "a b"] [--mantener]
# Para cada app (carpeta hermana del kit, o la de PROBAR_CARPETA):
#   1. saca una copia aparte de origin/main (git worktree en una carpeta temporal): la app no se toca;
#   2. instala sus piezas (bun install --frozen-lockfile);
#   3. cambia la copia instalada del kit por la de esta carpeta (con el paquete recién compilado);
#   4. pone al día lo común (scripts/base-sincronizar.ts), como haría la tanda;
#   5. pasa tipos (tsc), tests (bun run test) y build (bun run build).
# Al final dice qué ha pasado en cada app y sale con error si alguna falla. Con --mantener deja las copias
# para mirarlas; si no, las borra.
set -uo pipefail

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CARPETA="${PROBAR_CARPETA:-$(dirname "$KIT")}"
REPOS="cse-singular-stays terrats demo-cuadro-de-mando customer-hub"
MANTENER=0

uso() {
  echo 'Uso: bash scripts/probar-en-apps.sh [--repos "a b"] [--mantener]' >&2
  exit 2
}

while [ $# -gt 0 ]; do
  case "$1" in
    --repos) REPOS="${2:-}"; shift 2 ;;
    --mantener) MANTENER=1; shift ;;
    *) uso ;;
  esac
done
[ -n "$REPOS" ] || uso

echo "== Compilando el paquete del kit"
(cd "$KIT" && bun run paquete:build) || { echo "El paquete del kit no compila." >&2; exit 1; }

# Copia del kit tal como se instalaría: lo guardado y lo nuevo sin guardar, sin lo que git ignora.
PAQUETE="$(mktemp -d "${TMPDIR:-/tmp}/kit-local-XXXXXX")"
(cd "$KIT" && git ls-files -co --exclude-standard -z | xargs -0 tar -cf - 2>/dev/null) | tar -xf - -C "$PAQUETE"
cp -R "$KIT/paquete/compilado/." "$PAQUETE/paquete/compilado/"

RESUMEN=()
FALLOS=0
apunta() { RESUMEN+=("$1: $2"); echo "== $1: $2"; }

for repo in $REPOS; do
  dir="$CARPETA/$repo"
  echo "::group::$repo"
  if [ ! -d "$dir/.git" ]; then apunta "$repo" "no está en $CARPETA"; echo "::endgroup::"; continue; fi
  copia="$(mktemp -d "${TMPDIR:-/tmp}/probar-$repo-XXXXXX")"
  rmdir "$copia"
  paso="sacar la copia"
  (
    set -e
    git -C "$dir" fetch -q origin main
    git -C "$dir" worktree add -q --detach "$copia" origin/main
  ) || { apunta "$repo" "falla al $paso"; FALLOS=1; echo "::endgroup::"; continue; }

  (
    set -e
    cd "$copia"
    echo "-- instalar"; bun install --frozen-lockfile >/dev/null
    rm -rf node_modules/kit-apps-gonzalo
    cp -R "$PAQUETE" node_modules/kit-apps-gonzalo
    echo "-- lo común"; bun "$KIT/scripts/base-sincronizar.ts" .
    echo "-- tipos"; bunx tsc --noEmit
    echo "-- tests"; bun run test
    echo "-- build"; bun run build
  ) 2>&1 | tee "${TMPDIR:-/tmp}/probar-$repo.log"
  if [ "${PIPESTATUS[0]}" = 0 ]; then
    apunta "$repo" "bien (tipos, tests y build)"
  else
    apunta "$repo" "FALLA: mira ${TMPDIR:-/tmp}/probar-$repo.log"
    FALLOS=1
  fi

  if [ "$MANTENER" = 1 ]; then
    echo "Copia guardada en $copia"
  else
    git -C "$dir" worktree remove --force "$copia" 2>/dev/null || rm -rf "$copia"
    git -C "$dir" worktree prune
  fi
  echo "::endgroup::"
done

rm -rf "$PAQUETE"
echo
echo "Resumen:"
for linea in "${RESUMEN[@]}"; do echo "  $linea"; done
exit "$FALLOS"
