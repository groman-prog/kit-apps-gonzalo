#!/usr/bin/env bash
# Tanda (GRL-929): el mismo cambio en las cuatro apps, de una vez, con una PR en borrador por app.
#   bash scripts/tanda.sh --rama <rama> --titulo "<título>" --cuerpo <archivo.md> [--pruebas] [--repos "a b"] -- <orden>
# Para cada app (carpeta hermana del kit, o la de TANDA_CARPETA):
#   1. trae main y pone la rama encima (si la rama remota tiene trabajo sin fusionar, salta esa app);
#   2. ejecuta la orden dentro de la app (por ejemplo: bun ../kit-apps-gonzalo/scripts/base-sincronizar.ts .);
#   3. si no cambia nada, pasa a la siguiente;
#   4. con --pruebas: bun run test, bun run build y el lint solo de lo cambiado (scripts/lint-cambiado.sh);
#   5. commit (título y, si existe, el pie de TANDA_PIE), push y PR en borrador contra main.
# Nunca empuja a main, ni fuerza, ni reescribe lo subido. Al final dice qué ha pasado en cada app.
set -uo pipefail

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CARPETA="${TANDA_CARPETA:-$(dirname "$KIT")}"
REPOS="cse-singular-stays terrats demo-cuadro-de-mando customer-hub"
DUENO="${TANDA_DUENO:-groman-prog}"
RAMA="" TITULO="" CUERPO="" PRUEBAS=0

uso() {
  echo 'Uso: bash scripts/tanda.sh --rama <rama> --titulo "<título>" --cuerpo <archivo.md> [--pruebas] [--repos "a b"] -- <orden>' >&2
  exit 2
}

while [ $# -gt 0 ]; do
  case "$1" in
    --rama) RAMA="${2:-}"; shift 2 ;;
    --titulo) TITULO="${2:-}"; shift 2 ;;
    --cuerpo) CUERPO="${2:-}"; shift 2 ;;
    --repos) REPOS="${2:-}"; shift 2 ;;
    --pruebas) PRUEBAS=1; shift ;;
    --) shift; break ;;
    *) uso ;;
  esac
done
ORDEN="$*"
[ -n "$RAMA" ] && [ -n "$TITULO" ] && [ -n "$ORDEN" ] && [ -f "$CUERPO" ] || uso
case "$RAMA" in main|master) echo "La tanda nunca trabaja en main." >&2; exit 2 ;; esac
CUERPO="$(cd "$(dirname "$CUERPO")" && pwd)/$(basename "$CUERPO")"

RESUMEN=()
apunta() { RESUMEN+=("$1: $2"); echo "== $1: $2"; }

for repo in $REPOS; do
  dir="$CARPETA/$repo"
  echo "::group::$repo"
  if [ ! -d "$dir/.git" ]; then apunta "$repo" "no está en $CARPETA"; echo "::endgroup::"; continue; fi
  (
    set -e
    cd "$dir"
    git fetch -q origin main
    remota=0
    if git fetch -q origin "$RAMA" 2>/dev/null; then
      remota=1
      if ! git merge-base --is-ancestor FETCH_HEAD origin/main; then
        echo "SALTA: la rama $RAMA tiene trabajo sin fusionar en $repo."
        exit 10
      fi
      git update-ref "refs/tanda/remota" FETCH_HEAD
    fi
    if [ -n "$(git status --porcelain)" ]; then echo "SALTA: hay cambios sin guardar en $repo."; exit 10; fi
    git checkout -q -B "$RAMA" origin/main
    bash -c "$ORDEN"
    if [ -z "$(git status --porcelain)" ]; then exit 11; fi
    if [ "$PRUEBAS" = 1 ]; then
      bun run test
      bun run build
      bash "$KIT/scripts/lint-cambiado.sh"
    fi
    git add -A
    if [ -n "${TANDA_PIE:-}" ]; then git commit -q -m "$TITULO" -m "$TANDA_PIE"; else git commit -q -m "$TITULO"; fi
    # La rama remota solo tiene historia ya fusionada en main: se junta sin cambiar nada, para no forzar.
    if [ "$remota" = 1 ]; then git merge -q -s ours --no-edit refs/tanda/remota -m "Junta la rama remota (historia ya fusionada en main) sin cambiar nada"; fi
    git push -q -u origin "$RAMA"
    abierta="$(gh api "repos/$DUENO/$repo/pulls?head=$DUENO:$RAMA&state=open" --jq '.[0].html_url // empty')"
    if [ -n "$abierta" ]; then echo "PR: $abierta"; exit 0; fi
    gh api "repos/$DUENO/$repo/pulls" -f title="$TITULO" -f head="$RAMA" -f base=main -F draft=true -F body=@"$CUERPO" --jq '"PR: " + .html_url'
  ) 2>&1 | tee "/tmp/tanda-$repo.log"
  estado=${PIPESTATUS[0]}
  echo "::endgroup::"
  case "$estado" in
    0) apunta "$repo" "$(grep -o 'PR: .*' "/tmp/tanda-$repo.log" | tail -1)" ;;
    10) apunta "$repo" "$(grep -o 'SALTA: .*' "/tmp/tanda-$repo.log" | tail -1)" ;;
    11) apunta "$repo" "sin cambios" ;;
    *) apunta "$repo" "FALLO (mira /tmp/tanda-$repo.log)" ;;
  esac
done

echo
printf '%s\n' "${RESUMEN[@]}"
printf '%s\n' "${RESUMEN[@]}" | grep -q "FALLO" && exit 1
exit 0
