#!/bin/zsh
# Crea dist/Etichettando-<versione>-mac-<arm64 o intel>.dmg: un'app con Node.js incluso, che non richiede altro.
# NODE_BIN sceglie quale Node.js includere (per esempio la versione x64 per i Mac Intel). Deve essere quello ufficiale di
# nodejs.org: quello di Homebrew dipende da librerie che sugli altri Mac non ci sono.
set -e
cartella=${0:A:h:h:h}; cd "$cartella"
node=${NODE_BIN:-$(command -v node)}; node=${node:A}
[[ -x $node ]] || { echo "Node.js non trovato. / Node.js not found."; exit 1 }
otool -L "$node" | tail -n +2 | grep -vqE '^[[:space:]]+(/usr/lib/|/System/)' && { echo "$node dipende da librerie esterne: usa quello di nodejs.org. / Use the nodejs.org build."; exit 1 }
arch=$(lipo -archs "$node"); arch=${arch/#%x86_64/intel} licenza=${node:h:h}/LICENSE
[[ -f $licenza ]] || { echo "Manca la licenza di Node.js: $licenza"; exit 1 }
versione=$(plutil -extract version raw -o - package.json)
minimo=$(otool -l "$node" | awk '/minos|LC_VERSION_MIN_MACOSX/{m=1} $1=="minos"||(m&&$1=="version"){print $2; exit}')
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/dmg"; app="$tmp/dmg/Etichettando.app"

sed -e 's/@CARTELLA@//; s/@NODE@//; s/@PORTA@/8421/' strumenti/mac/app.applescript >"$tmp/app.applescript"
osacompile -s -o "$app" "$tmp/app.applescript"
risorse="$app/Contents/Resources" prog="$app/Contents/Resources/programma"
mkdir -p "$prog/strumenti/mac"
cp -R server.js aggiorna.js package.json LICENSE public "$prog/"
cp strumenti/mac/{libera.sh,scheda.js,aggiorna.sh} "$prog/strumenti/mac/"
cp strumenti/mac/avvia.sh "$risorse/"
cp strumenti/mac/icona.icns "$risorse/applet.icns"; rm -f "$risorse/Assets.car"
cp "$licenza" "$risorse/LICENSE-Node.js.txt"
cp "$node" "$app/Contents/MacOS/node"
find "$app" -name .DS_Store -delete

plist="$app/Contents/Info.plist"
plutil -remove CFBundleIconName "$plist" 2>/dev/null || true
for kv in CFBundleIconFile=applet CFBundleIdentifier=app.etichettando CFBundleShortVersionString=$versione CFBundleVersion=$versione LSMinimumSystemVersion=$minimo \
  "NSAppleEventsUsageDescription=To return to the editor tab that is already open. / Per tornare alla scheda dell'editor già aperta."; do
  plutil -replace "${kv%%=*}" -string "${kv#*=}" "$plist"
done
# Firma locale: senza, macOS direbbe che l'app è danneggiata. Node.js conserva la sua firma originale.
xattr -cr "$app"; codesign --force -s - "$app"; codesign --verify --deep --strict "$app"

ln -s /Applications "$tmp/dmg/Applications"
cat >"$tmp/dmg/Leggimi - Read me.txt" <<T
ITALIANO
1. Trascina Etichettando su Applications.
2. Aprila. La prima volta macOS la blocca, perché non è firmata con un account Apple a pagamento.
3. Vai in Impostazioni di Sistema > Privacy e sicurezza e premi "Apri comunque".
L'editor si apre nel browser. Per chiuderlo: tasto destro sull'icona nel Dock > Esci.

ENGLISH
1. Drag Etichettando onto Applications.
2. Open it. The first time, macOS blocks it because it is not signed with a paid Apple account.
3. Go to System Settings > Privacy & Security and click "Open Anyway".
The editor opens in your browser. To quit: right-click the Dock icon > Quit.
T
mkdir -p dist; dmg="dist/Etichettando-$versione-mac-$arch.dmg"
hdiutil create -quiet -ov -volname Etichettando -srcfolder "$tmp/dmg" -format UDZO "$dmg"
echo "$dmg ($(du -h "$dmg" | cut -f1 | tr -d ' '), Node.js $("$node" -v 2>/dev/null || echo '?'), macOS $minimo+)"
