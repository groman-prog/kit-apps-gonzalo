#!/usr/bin/env bash
# Probar el molde (GRL-931): monta en una carpeta aparte la app de plantillas/molde con el kit de esta carpeta y
# comprueba que nace bien, sin subir nada ni tocar Lovable.
#   bash scripts/probar-molde.sh [--mantener] [--sin-base] [--sin-comprobar]
# Pasos: instalar piezas (bun install), poner el kit local, lo común al día, build (genera las rutas), tipos, tests,
# lint, migraciones en una base desechable (scripts/probar-migraciones.sh; necesita PGHOST, PGUSER y PGPASSWORD de un
# Postgres local) y el guion de comprobación con la sesión de mentira (npm run comprobar).
set -uo pipefail

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MANTENER=0
BASE=1
COMPROBAR=1

uso() {
  echo 'Uso: bash scripts/probar-molde.sh [--mantener] [--sin-base] [--sin-comprobar]' >&2
  exit 2
}

while [ $# -gt 0 ]; do
  case "$1" in
    --mantener) MANTENER=1; shift ;;
    --sin-base) BASE=0; shift ;;
    --sin-comprobar) COMPROBAR=0; shift ;;
    *) uso ;;
  esac
done

echo "== Compilando el paquete del kit"
(cd "$KIT" && bun run paquete:build >/dev/null) || { echo "El paquete del kit no compila." >&2; exit 1; }

PAQUETE="$(mktemp -d "${TMPDIR:-/tmp}/kit-local-XXXXXX")"
(cd "$KIT" && git ls-files -co --exclude-standard -z | grep -zv '^plantillas/molde/' | xargs -0 tar -cf - 2>/dev/null) | tar -xf - -C "$PAQUETE"
cp -R "$KIT/paquete/compilado/." "$PAQUETE/paquete/compilado/"

APP="$(mktemp -d "${TMPDIR:-/tmp}/molde-XXXXXX")"
(cd "$KIT/plantillas/molde" && git ls-files -co --exclude-standard -z . | xargs -0 tar -cf - 2>/dev/null) | tar -xf - -C "$APP"

RESUMEN=()
FALLOS=0
paso() {
  local nombre="$1"; shift
  echo "-- $nombre"
  if (cd "$APP" && "$@"); then RESUMEN+=("$nombre: bien"); else RESUMEN+=("$nombre: FALLA"); FALLOS=1; fi
}

paso "instalar" bun install
# El molde aún no tiene Cloud (Lovable pone su .env al activarlo): para probarlo, una dirección y una clave de mentira.
# La sesión de mentira contesta todo lo de Supabase; nada sale de la prueba.
printf 'VITE_SUPABASE_URL=https://molde-de-prueba.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=clave-de-mentira\n' > "$APP/.env.local"
rm -rf "$APP/node_modules/kit-apps-gonzalo" && cp -R "$PAQUETE" "$APP/node_modules/kit-apps-gonzalo"
# El molde no lleva los workflows de los agentes: los pega Gonzalo una vez en la app (README del molde, «Lo que solo
# puede hacer Gonzalo»). Aquí se ponen como los pondría él; el resto de lo común tiene que venir al día en el molde.
mkdir -p "$APP/.github/workflows" && cp "$KIT"/base/comunes/workflows/*.yml "$APP/.github/workflows/"
paso "lo común al día" bun "$KIT/scripts/base-comprobar.ts" .
paso "build" bun run build
paso "tipos" bunx tsc --noEmit
paso "tests" bun run test
paso "lint" bun run lint
if [ "$BASE" = 1 ]; then paso "migraciones en base desechable" bash scripts/probar-migraciones.sh; fi
if [ "$COMPROBAR" = 1 ]; then
  # En el entorno de nube el navegador ya instalado no es el de la versión de Playwright del molde: se le indica.
  if [ -x /opt/pw-browsers/chromium ]; then
    cat > "$APP/e2e/comprobar.local.config.ts" <<'EOF'
import base from "./comprobar.config";
export default {
  ...base,
  projects: base.projects?.map((p) => ({
    ...p,
    use: { ...p.use, launchOptions: { executablePath: "/opt/pw-browsers/chromium" } },
  })),
};
EOF
    paso "guion de comprobación" bunx playwright test -c e2e/comprobar.local.config.ts
  else
    paso "guion de comprobación" npm run comprobar
  fi
fi

rm -rf "$PAQUETE"
if [ "$MANTENER" = 1 ]; then echo "Molde montado en $APP"; else rm -rf "$APP"; fi
echo
echo "Resumen del molde:"
for linea in "${RESUMEN[@]}"; do echo "  $linea"; done
exit "$FALLOS"
