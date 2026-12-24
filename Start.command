#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null; then
  echo "Node.js is missing: install it from https://nodejs.org and open this file again."
  echo "Manca Node.js: installalo da https://nodejs.org e riapri questo file."
  exit 1
fi
/bin/zsh strumenti/mac/libera.sh "$PWD" ${PORT:-8420}
node server.js --open
