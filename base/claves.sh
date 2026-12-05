#!/usr/bin/env bash
# Base común (GRL-821 y GRL-827): busca claves olvidadas en todo el historial de la app.
# Se ejecuta desde la carpeta de la app, descargada con todo su historial. Las reglas están en su .gitleaks.toml.
set -euo pipefail
dir="$(mktemp -d)"
curl -sSfL -o "$dir/gitleaks.tgz" \
  https://github.com/gitleaks/gitleaks/releases/download/v8.24.3/gitleaks_8.24.3_linux_x64.tar.gz
echo "9991e0b2903da4c8f6122b5c3186448b927a5da4deef1fe45271c3793f4ee29c  $dir/gitleaks.tgz" | sha256sum -c -
tar xzf "$dir/gitleaks.tgz" -C "$dir" gitleaks
"$dir/gitleaks" git --redact --no-banner --config .gitleaks.toml .
