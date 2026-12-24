#!/bin/zsh
# Usato dall'app per il Mac. Scrive "attivo" se l'editor risponde già, altrimenti lo avvia e scrive il suo pid.
# Argomenti: cartella del progetto, percorso di node trovato alla creazione dell'app, porta, cartella dei dati (facoltativa).
cartella=$1 node=$2 porta=$3
[[ -z $4 ]] || export ETICHETTANDO_DATI=$4
stato() { curl -fs -m 2 "http://127.0.0.1:$porta/api/stato" 2>/dev/null }
risponde() { stato | grep -q '"stampante"' }
[[ -r $cartella/server.js ]] || { echo "Project folder not found. Create the app again.\nCartella del progetto non trovata. Ricrea l'app." >&2; exit 1 }
/bin/zsh "$cartella/strumenti/mac/libera.sh" "$cartella" $porta
case $? in
  1) echo attivo; exit 0 ;;
  2) echo "Port $porta is used by another program.\nLa porta $porta è usata da un altro programma." >&2; exit 1 ;;
esac
if [[ ! -x $node ]]; then
  node=$(PATH="$PATH:/opt/homebrew/bin:/usr/local/bin" command -v node || /bin/zsh -lic 'command -v node' 2>/dev/null | tail -1)
  [[ -x $node ]] || { echo "Node.js is missing: install it from nodejs.org.\nManca Node.js: installalo da nodejs.org." >&2; exit 1 }
fi
registro=${TMPDIR:-/tmp}/etichettando.log
cd "$cartella" || exit 1
PORT=$porta nohup "$node" server.js >"$registro" 2>&1 </dev/null &
pid=$!
# Il primo avvio può essere lento: macOS controlla Node.js e lo legge dal disco. Se il programma si chiude, si esce subito.
for i in {1..300}; do
  risponde && { echo $pid; exit 0 }
  kill -0 $pid 2>/dev/null || break
  sleep .2
done
kill $pid 2>/dev/null
echo "The editor did not start. / L'editor non si è avviato.\n$(tail -3 "$registro")" >&2
exit 1
