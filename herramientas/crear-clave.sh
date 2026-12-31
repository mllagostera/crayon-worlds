#!/usr/bin/env bash
# Creates the upload key and saves it as a repository secret. Run it ONCE on your computer.
# Needs: Java (keytool) and GitHub CLI, signed in (gh auth login).
set -euo pipefail
DESTINO="${1:-$HOME/crayon-worlds-subida.jks}"
[ -e "$DESTINO" ] && { echo "$DESTINO already exists; it will not be overwritten."; exit 1; }
read -rsp "Choose a password (6 characters or more): " CLAVE; echo
export CLAVE
keytool -genkeypair -keystore "$DESTINO" -storetype PKCS12 -alias subida -keyalg RSA -keysize 2048 \
  -validity 10000 -dname "CN=Crayon Worlds" -storepass:env CLAVE
base64 < "$DESTINO" | tr -d '\n' | gh secret set KEYSTORE_BASE64
printf %s "$CLAVE" | gh secret set KEYSTORE_PASSWORD
echo "Done. Keep $DESTINO and the password somewhere safe (a password manager)."
