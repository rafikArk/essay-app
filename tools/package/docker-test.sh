#!/usr/bin/env bash
# Tests install, update, remove, and purge of the package in a clean ubuntu:24.04 container.
# Run "make package" first. A test library must keep its sha256sum after each step
# (FR-040, FR-041).
set -euo pipefail
cd "$(dirname "$0")/../.."

version=$(go run ./tools/version)
# The Docker daemon can have a private /tmp, so the folder is in the tree.
work=$(mktemp -d "$PWD/build/docker-test.XXXXXX")
chmod 755 "$work"
trap 'rm -rf "$work"' EXIT
cp "build/release/essayapp_${version}_amd64.deb" "$work/old.deb"
VERSION=$version+test1 RELEASE=$work/next tools/package/build-deb.sh
cp "$work/next/essayapp_${version}+test1_amd64.deb" "$work/new.deb"
XDG_DATA_HOME=$work/data go run -tags webkit2_41 ./tools/exportref \
	-in testdata/export/input/ref-ar.json -load
cp "$work/data/essayapp/library.db" "$work/library.db"
chmod -R a+rX "$work"

# Set DOCKER_NETWORK=host if the default container network has no DNS.
docker run --rm ${DOCKER_NETWORK:+--network "$DOCKER_NETWORK"} -e "OLD=$version" -e "NEW=$version+test1" -v "$work:/r:ro" ubuntu:24.04 bash -euc '
export DEBIAN_FRONTEND=noninteractive
library=/root/.local/share/essayapp/library.db
install -D /r/library.db "$library"
sum=$(sha256sum "$library")

same_library() {
	[ "$(sha256sum "$library")" = "$sum" ] || { echo "FAIL: library changed after $1"; exit 1; }
	echo "OK: library unchanged after $1"
}
check_version() {
	[ "$(dpkg-query -W -f "\${Version}" essayapp)" = "$1" ] || { echo "FAIL: version is not $1"; exit 1; }
	echo "OK: version $1"
}

apt-get update -qq
apt-get install -y -qq /r/old.deb >/dev/null
for p in essayapp hunspell-ar hunspell-en-us libwebkit2gtk-4.1-0; do
	dpkg -s "$p" | grep -q "^Status: install ok installed" || { echo "FAIL: $p"; exit 1; }
	echo "OK: $p installed"
done
check_version "$OLD"
same_library install
ldd /usr/bin/essayapp | grep "not found" && { echo "FAIL: missing shared library"; exit 1; }
echo "OK: shared libraries found"

apt-get install -y -qq /r/new.deb >/dev/null
check_version "$NEW"
same_library update

apt-get remove -y -qq essayapp >/dev/null
[ ! -e /usr/bin/essayapp ] || { echo "FAIL: program file stays after remove"; exit 1; }
same_library remove

# apt does not know a removed local package, so dpkg purges it.
dpkg --purge essayapp
same_library purge
echo "ALL OK"
'
