#!/usr/bin/env bash
# Crea la clave de subida y la guarda como secreto del repositorio. Ejecútalo UNA vez en tu ordenador.
# Necesita: Java (keytool) y GitHub CLI con la sesión iniciada (gh auth login).
set -euo pipefail
DESTINO="${1:-$HOME/crayon-worlds-subida.jks}"
[ -e "$DESTINO" ] && { echo "Ya existe $DESTINO; no lo sobrescribo."; exit 1; }
read -rsp "Elige una contraseña (mínimo 6 caracteres): " CLAVE; echo
export CLAVE
keytool -genkeypair -keystore "$DESTINO" -storetype PKCS12 -alias subida -keyalg RSA -keysize 2048 \
  -validity 10000 -dname "CN=Crayon Worlds" -storepass:env CLAVE
base64 < "$DESTINO" | tr -d '\n' | gh secret set KEYSTORE_BASE64
printf %s "$CLAVE" | gh secret set KEYSTORE_PASSWORD
echo "Listo. Guarda $DESTINO y la contraseña en un sitio seguro (gestor de contraseñas)."
