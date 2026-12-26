# Contract: release files and the `.deb` package

Reasons: [../research.md](../research.md) R15.

## Release files

| File | Content |
|---|---|
| `essayapp_<version>_amd64.deb` | The package below |
| `essayapp-<version>-linux-amd64` | The same binary as `/usr/bin/essayapp`. It needs the dependencies on the system (spec Assumptions). |
| `SHA256SUMS` | `sha256sum` of the two files |

`make package` builds all three into `build/release/`. It runs `wails build -tags webkit2_41` first.

## Package files

| Path | Mode | Source |
|---|---|---|
| `/usr/bin/essayapp` | 0755 | `build/bin/essayapp` |
| `/usr/share/applications/essayapp.desktop` | 0644 | `build/linux/essayapp.desktop` |
| `/usr/share/icons/hicolor/<N>x<N>/apps/essayapp.png`, N = 16, 24, 32, 48, 64, 128, 256, 512 | 0644 | `docs/assets/icon/essayapp-<N>.png` |
| `/usr/share/doc/essayapp/copyright` | 0644 | `build/linux/copyright` (DEP-5) |
| `/usr/share/doc/essayapp/OFL.txt` | 0644 | `frontend/src/assets/fonts/OFL.txt` |

All files belong to `root:root`. The package has no `preinst`, `postinst`, `prerm`, or `postrm` (FR-040).

## `DEBIAN/control`

```text
Package: essayapp
Version: <app.Version>
Architecture: amd64
Maintainer: <maintainer from build/linux/maintainer>
Depends: libwebkit2gtk-4.1-0 (>= 2.44), libgtk-3-0t64 | libgtk-3-0, hunspell-en-us, hunspell-ar
Section: editors
Priority: optional
Installed-Size: <du -sk of the staged tree>
Description: Offline essay writing app for English and Arabic
 essayApp helps a writer plan, draft, and rewrite an essay with a
 structured method. It works with no network.
```

## `essayapp.desktop`

```ini
[Desktop Entry]
Type=Application
Name=essayApp
Name[ar]=essayApp
GenericName=Essay Writer
GenericName[ar]=محرر المقالات
Comment=Plan, write, and rewrite essays in English and Arabic
Comment[ar]=خطط لمقالك واكتبه وأعد صياغته بالعربية والإنجليزية
Exec=essayapp
Icon=essayapp
Terminal=false
Categories=Office;WordProcessor;
StartupWMClass=<value from xprop WM_CLASS>
```

- `desktop-file-validate` must pass. It is in `desktop-file-utils`, which Ubuntu desktop installs.
- The Arabic texts are a proposal. Plan decision D11 records it.

## Checks

| Check | Command | Expected |
|---|---|---|
| Layout | `dpkg-deb --contents essayapp_*.deb` | Exactly the files above |
| Control | `dpkg-deb --info essayapp_*.deb` | The control fields above, no maintainer scripts |
| Clean install | Docker `ubuntu:24.04`: `apt-get update && apt-get install -y ./essayapp_*.deb` | Exit 0. `dpkg -s hunspell-ar hunspell-en-us libwebkit2gtk-4.1-0` shows "installed". |
| Update | Install version N, then N+1 | `dpkg -s essayapp` shows N+1. A test library in `$HOME/.local/share/essayapp/` has the same `sha256sum`. |
| Remove | `apt-get remove essayapp`, then `purge` | The library has the same `sha256sum`. |
