#!/bin/zsh
# Crea "Zebra Labels.app" nella cartella Applicazioni dell'utente. ZEBRA_APP_DIR e PORT permettono di cambiare posto e porta.
set -e
cartella=${0:A:h}
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
node=$(command -v node) || { echo "Node.js is missing: install it from https://nodejs.org and try again."; echo "Manca Node.js: installalo da https://nodejs.org e riprova."; exit 1 }
dove=${ZEBRA_APP_DIR:-$HOME/Applications} app=$dove/"Zebra Labels.app" id=local.zebra-label-editor
if [[ -e $app && $(defaults read "$app/Contents/Info" CFBundleIdentifier 2>/dev/null) != $id ]]; then echo "Another app already uses this name / Esiste già un'altra app con questo nome: $app"; exit 1; fi
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
CARTELLA=$cartella NODO=$node PORTA=${PORT:-8420} "$node" -e '
  const fs = require("fs"), q = s => s.replace(/[\\"]/g, "\\$&");
  const s = fs.readFileSync(process.argv[1], "utf8").replace("@CARTELLA@", () => q(process.env.CARTELLA)).replace("@NODE@", () => q(process.env.NODO)).replace("@PORTA@", () => String(Number(process.env.PORTA) || 8420));
  fs.writeFileSync(process.argv[2], s)' "$cartella/strumenti/mac/app.applescript" "$tmp/app.applescript"
nuova="$tmp/Zebra Labels.app"
osacompile -s -o "$nuova" "$tmp/app.applescript"
cp "$cartella/strumenti/mac/avvia.sh" "$nuova/Contents/Resources/avvia.sh"
cp "$cartella/strumenti/mac/icona.icns" "$nuova/Contents/Resources/applet.icns"
rm -f "$nuova/Contents/Resources/Assets.car"
plist="$nuova/Contents/Info.plist"
plutil -remove CFBundleIconName "$plist" 2>/dev/null || true
plutil -replace CFBundleIconFile -string applet "$plist"
plutil -replace NSAppleEventsUsageDescription -string "To return to the editor tab that is already open. / Per tornare alla scheda dell'editor già aperta." "$plist"
plutil -replace CFBundleIdentifier -string $id "$plist"
xattr -cr "$nuova"
codesign --force -s - "$nuova" >/dev/null 2>&1
mkdir -p "$dove"; rm -rf "$app"; mv "$nuova" "$app"
echo "Created: $app"
echo "Drag it to the Dock. If you move this project folder, create the app again."
echo "Trascinala nel Dock. Se sposti la cartella del progetto, ricrea l'app."
[[ -n $ZEBRA_APP_DIR ]] || open -R "$app"
