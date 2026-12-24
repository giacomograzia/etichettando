#!/bin/zsh
# Chiude una versione precedente dell'editor rimasta aperta. Tocca solo un server.js avviato da questa stessa cartella.
# Esce con 0 se la porta è libera, 1 se risponde già la versione aggiornata, 2 se la porta è occupata da altro.
cartella=${1:A} porta=$2
pid=$(lsof -nP -tiTCP:$porta -sTCP:LISTEN 2>/dev/null | head -1)
[[ -n $pid ]] || exit 0
curl -fs -m 3 "http://127.0.0.1:$porta/api/stato" 2>/dev/null | grep -q '"aggiornato":true' && exit 1
dove=$(lsof -a -p $pid -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')
[[ $(ps -p $pid -o command=) == *server.js* && ${dove:A} == $cartella ]] || exit 2
kill $pid
for i in {1..20}; do kill -0 $pid 2>/dev/null || exit 0; sleep .1; done
exit 2
