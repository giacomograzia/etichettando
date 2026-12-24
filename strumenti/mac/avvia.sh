#!/bin/zsh
# Usato dall'app per il Mac. Scrive "attivo" se l'editor risponde già, altrimenti lo avvia e scrive il suo pid.
# Argomenti: cartella del progetto, percorso di node trovato alla creazione dell'app, porta, pid già avviato dall'app.
cartella=$1 node=$2 porta=$3 mio=$4
stato() { curl -fs -m 2 "http://127.0.0.1:$porta/api/stato" 2>/dev/null }
risponde() { stato | grep -q '"stampante"' }
if risponde; then
  stato | grep -q '"aggiornato":true' && { echo attivo; exit 0 }
  # Il programma è stato aggiornato: si riavvia quello aperto da questa app, mai uno aperto altrove.
  if [[ -n $mio ]] && ps -p $mio -o command= | grep -q 'server.js'; then kill $mio; sleep .5
  else echo "An older version is still open. Close its Terminal window, then click this app again.\nÈ ancora aperta una versione precedente. Chiudi la sua finestra del Terminale, poi fai di nuovo clic su questa app." >&2; exit 1; fi
fi
[[ -r $cartella/server.js ]] || { echo "Project folder not found. Create the app again.\nCartella del progetto non trovata. Ricrea l'app." >&2; exit 1 }
if [[ ! -x $node ]]; then
  node=$(PATH="$PATH:/opt/homebrew/bin:/usr/local/bin" command -v node || /bin/zsh -lic 'command -v node' 2>/dev/null | tail -1)
  [[ -x $node ]] || { echo "Node.js is missing: install it from nodejs.org.\nManca Node.js: installalo da nodejs.org." >&2; exit 1 }
fi
registro=${TMPDIR:-/tmp}/zebra-labels.log
cd "$cartella" || exit 1
PORT=$porta nohup "$node" server.js >"$registro" 2>&1 </dev/null &
pid=$!
for i in {1..40}; do
  risponde && { echo $pid; exit 0 }
  kill -0 $pid 2>/dev/null || break
  sleep .2
done
kill $pid 2>/dev/null
echo "The editor did not start. / L'editor non si è avviato.\n$(tail -3 "$registro")" >&2
exit 1
