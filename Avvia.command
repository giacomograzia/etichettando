#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null; then
  echo "Manca Node.js: installalo da https://nodejs.org e riapri questo file."
  exit 1
fi
node server.js --apri
