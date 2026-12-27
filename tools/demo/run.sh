#!/usr/bin/env bash
# Makes a new demo library in build/demo/, then starts the app on it.
# Argument: the interface language, "system", "en", or "ar" (specs/007-app-tour/contracts/demo.md).
set -euo pipefail
cd "$(dirname "$0")/../.."
export GOTOOLCHAIN=local

if [[ $(uname) != Linux ]]; then
	echo "make demo runs on Linux only." >&2
	exit 2
fi
ui=${1:-system}
binary=build/bin/essayapp
demo=$PWD/build/demo

# Build only when a source file is newer than the program (007 research R19).
if [[ ! -x $binary ]] ||
	[[ -n $(find main.go go.mod internal frontend/src frontend/package.json -type f -newer "$binary" -print -quit) ]]; then
	make build
fi

# The app holds this lock while it is open. Do not remove the library under it.
lock=$demo/data/essayapp/library.db.lock
if [[ -e $lock ]] && ! flock -n "$lock" true; then
	echo "Close the demo window first." >&2
	exit 1
fi
rm -rf "$demo"

# nvm.sh does not work with "set -eu".
set +eu
source "$HOME/.nvm/nvm.sh" && nvm use 22 >/dev/null
node=$?
set -eu
if ((node != 0)); then
	echo "Node 22 is not available from nvm." >&2
	exit 1
fi
go run -tags webkit2_41 ./tools/demo -out "$demo" -ui "$ui"

XDG_DATA_HOME=$demo/data XDG_CONFIG_HOME=$demo/config XDG_CACHE_HOME=$demo/cache "$binary"
