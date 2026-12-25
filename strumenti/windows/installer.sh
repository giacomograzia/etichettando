#!/usr/bin/env bash
# Crea dist/Etichettando-<versione>-windows.exe da Mac o Linux. Serve NSIS (makensis).
# Uso: strumenti/windows/installer.sh node-v…-win-x64.zip   (scaricato da https://nodejs.org/dist)
set -euo pipefail
cd "$(dirname "$0")/../.."
zip=${1:?"Indica lo zip di Node.js per Windows (win-x64) / Pass the Node.js win-x64 zip"}
command -v makensis >/dev/null || { echo "Manca NSIS / NSIS is missing: brew install makensis, apt install nsis"; exit 1; }
versione=$(node -p 'JSON.parse(require("fs").readFileSync("package.json")).version')
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/f/programma" dist
radice=$(basename "$zip" .zip)
unzip -qoj "$zip" "$radice/node.exe" "$radice/LICENSE" -d "$tmp/node" </dev/null
mv "$tmp/node/node.exe" "$tmp/f/"; mv "$tmp/node/LICENSE" "$tmp/f/LICENSE-Node.js.txt"
cp -R server.js aggiorna.js package.json LICENSE public "$tmp/f/programma/"
cp strumenti/windows/icona.ico "$tmp/f/"
find "$tmp/f" -name .DS_Store -delete
exe="$PWD/dist/Etichettando-$versione-windows.exe"
# Su Mac makensis si blocca se la lingua del terminale non è UTF-8.
[[ $(uname) != Darwin ]] || export LC_ALL=en_US.UTF-8
makensis -V2 -WX -INPUTCHARSET UTF8 "-DUSCITA=$exe" "-DVERSIONE=$versione" "-DICONA=$PWD/strumenti/windows/icona.ico" "-DFILE=$tmp/f" strumenti/windows/installer.nsi
echo "$exe ($(du -h "$exe" | cut -f1 | tr -d ' '))"
