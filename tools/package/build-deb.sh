#!/usr/bin/env bash
# Builds the release files of specs/004-import-export/contracts/package.md into build/release/.
# Run "wails build -tags webkit2_41" first. For the update test, VERSION replaces app.Version
# and RELEASE replaces build/release.
set -euo pipefail
umask 022
cd "$(dirname "$0")/../.."

version=${VERSION:-$(go run ./tools/version)}
release=${RELEASE:-build/release}
program=essayapp-$version-linux-amd64
package=essayapp_${version}_amd64.deb
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

put() { # mode source target
	install -D -m "$1" "$2" "$stage/$3"
}

chmod 755 "$stage"
put 0755 build/bin/essayapp usr/bin/essayapp
put 0644 build/linux/essayapp.desktop usr/share/applications/essayapp.desktop
for n in 16 24 32 48 64 128 256 512; do
	put 0644 "docs/assets/icon/essayapp-$n.png" "usr/share/icons/hicolor/${n}x${n}/apps/essayapp.png"
done
put 0644 build/linux/copyright usr/share/doc/essayapp/copyright
put 0644 frontend/src/assets/fonts/OFL.txt usr/share/doc/essayapp/OFL.txt

size=$(du -sk "$stage" | cut -f1)
install -d -m 0755 "$stage/DEBIAN"
cat > "$stage/DEBIAN/control" <<CONTROL
Package: essayapp
Version: $version
Architecture: amd64
Maintainer: $(cat build/linux/maintainer)
Depends: libwebkit2gtk-4.1-0 (>= 2.44), libgtk-3-0t64 | libgtk-3-0, hunspell-en-us, hunspell-ar
Section: editors
Priority: optional
Installed-Size: $size
Description: Offline essay writing app for English and Arabic
 essayApp helps a writer plan, draft, and rewrite an essay with a
 structured method. It works with no network.
CONTROL

rm -rf "$release"
mkdir -p "$release"
dpkg-deb --root-owner-group --build "$stage" "$release/$package"
install -m 0755 build/bin/essayapp "$release/$program"
(cd "$release" && sha256sum "$package" "$program" > SHA256SUMS)
