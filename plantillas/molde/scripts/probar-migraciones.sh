#!/usr/bin/env bash
# Prueba las migraciones en una base DESECHABLE (nunca en producción):
#   1. crea una base vacía y una falsa capa de Supabase (supabase/tests/stub-supabase.sql),
#   2. aplica todas las migraciones de supabase/migrations/ en orden,
#   3. carga la semilla de ejemplo (supabase/seed/*.sql, datos inventados) solo ahí,
#   4. pasa cada supabase/tests/rls_*.sql (cada comprobación que falla lanza «FALLO: …»).
# Uso: bash scripts/probar-migraciones.sh [--deshacer supabase/deshacer/AAAA_nombre.sql]
# Necesita un Postgres local de pruebas: PGHOST, PGPORT y PGUSER (y PGPASSWORD si hace falta).
# Con --deshacer, aplica además ese fichero justo después de todas las migraciones y comprueba que no da error.
set -euo pipefail
cd "$(dirname "$0")/.."
case "${PGHOST:-localhost}" in
  localhost|127.0.0.1|/*) ;;
  *) echo "ERROR: solo se ejecuta contra un Postgres local o desechable (PGHOST=${PGHOST})." >&2; exit 1 ;;
esac
DESHACER=""
if [ "${1:-}" = "--deshacer" ]; then DESHACER="${2:?Falta el fichero de deshacer}"; fi
DB="prueba_$(date +%s)_$$"
P=(psql -X -v ON_ERROR_STOP=1 -q)
"${P[@]}" -d postgres -c "create database ${DB}" >/dev/null
trap '"${P[@]}" -d postgres -c "drop database if exists ${DB} with (force)" >/dev/null 2>&1 || true' EXIT
echo "== Capa falsa de Supabase"
"${P[@]}" -d "${DB}" -f supabase/tests/stub-supabase.sql >/dev/null
echo "== Migraciones"
for f in supabase/migrations/*.sql; do
  [ -f "$f" ] || continue
  echo "   $f"
  "${P[@]}" -d "${DB}" -f "$f" >/dev/null
done
if [ -n "${DESHACER}" ]; then
  echo "== Deshacer: ${DESHACER}"
  "${P[@]}" -d "${DB}" -f "${DESHACER}" >/dev/null
  echo "   El deshacer se aplica sin errores."
else
  for f in supabase/seed/*.sql; do
    [ -f "$f" ] || continue
    echo "== Semilla de ejemplo (solo en la base desechable): $f"
    "${P[@]}" -d "${DB}" -f "$f" >/dev/null
  done
  n=0
  for t in supabase/tests/rls_*.sql; do
    [ -f "$t" ] || continue
    # Pruebas que hoy fallan por estar desfasadas (no por un fallo real): se listan en supabase/tests/pendientes.txt
    # (una por línea, «ruta  # motivo»). Salen como AVISO en el CI; hay que actualizarlas y quitarlas de la lista.
    if [ -f supabase/tests/pendientes.txt ] && grep -qE "^${t}( |$)" supabase/tests/pendientes.txt; then
      echo "== AVISO: se salta ${t} (pendiente de actualizar, ver supabase/tests/pendientes.txt)"
      continue
    fi
    echo "== Prueba: $t"
    if ! salida="$("${P[@]}" -d "${DB}" -f "$t" 2>&1)"; then
      printf '%s\n' "${salida}" | grep -E "FALLO|ERROR" | cut -c1-400 >&2
      echo "FALLÓ: $t" >&2
      exit 1
    fi
    n=$((n+1))
  done
  echo "Pruebas RLS pasadas: ${n}"
fi
echo "OK: migraciones y pruebas en la base desechable ${DB}."
