#!/bin/zsh
# Usato da aggiorna.js: chiude Etichettando, sostituisce l'app con quella nuova e la riapre. Se la nuova non parte, rimette la precedente.
# Argomenti: app installata, app nuova, pid del server, porta, versione nuova, cartella temporanea da cancellare.
app=$1 nuova=$2 pid=$3 porta=$4 versione=$5 cartella=$6
vecchia="${app:h}/.Etichettando-precedente.app"
exec >"${TMPDIR:-/tmp}/etichettando-aggiornamento.log" 2>&1
chiudi() { # solo i processi di questa app: l'icona nel Dock e il suo Node.js
  local p c
  for i in {1..50}; do
    pids=(); ps -axo pid=,comm= | while read -r p c; do [[ $c == "$app/Contents/MacOS/applet" || $c == "$app/Contents/MacOS/node" ]] && pids+=$p; done
    (( $#pids )) || return 0
    (( i == 1 )) && kill $pids; (( i == 40 )) && kill -9 $pids
    sleep .2
  done
  return 1
}
apri() { for i in 1 2 3 4 5; do open "$app" && return; sleep 1; done; return 1 }
risponde() { curl -fs -m 10 "http://127.0.0.1:$porta/api/aggiornamento" | grep -q "\"versione\":\"$versione\"" }
sleep 1 # l'editor legge ancora una volta lo stato
kill $pid 2>/dev/null; chiudi || { rm -rf "$nuova"; apri; exit 1 }
rm -rf "$vecchia"
if mv "$app" "$vecchia"; then
  if mv "$nuova" "$app" && apri; then
    for i in {1..90}; do risponde && { rm -rf "$vecchia" "$cartella"; echo ok; exit 0 }; sleep 1; done
  fi
  echo "La versione $versione non è partita: rimetto la precedente."
  chiudi; rm -rf "$app"; mv "$vecchia" "$app"
fi
rm -rf "$nuova" "$cartella"; apri; exit 1
