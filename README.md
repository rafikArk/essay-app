# essayApp

<p align="center"><img src="docs/assets/icon/essayapp-256.png" width="128" alt="essayApp icon: a pen nib that draws a line"></p>

![essayApp in the light theme: an English essay with an Arabic phrase](docs/assets/screenshots/essay-en-light.png)

![essayApp in the dark theme with the Arabic interface: an Arabic essay](docs/assets/screenshots/essay-ar-dark.png)

essayApp is an offline writing app for Arabic and English essays. It runs on Linux and Windows.
To install the app on Windows, read [docs/install-windows.md](docs/install-windows.md).
It uses Wails v2, Go, Svelte, and TipTap. Each library keeps its essays in one SQLite file, `library.db`.
The default library is `$XDG_DATA_HOME/essayapp/`, which is usually `~/.local/share/essayapp/`.

## Libraries

A library is a folder. The folder name is the library name. The folder holds all files of the library.
You can keep more than one library, for example on a second disk.

The library switcher is at the bottom of the library pane. To open it, press `Control+Alt+O`.

- **New library** makes a folder at the location that you select.
- **Open library** opens a library folder. If the folder has no library, the app asks before it makes one.
- **Show in file manager** shows the folder of the open library.
- **Remove from list** removes an entry from the recent list. It does not delete files.

Another library opens in its own window. If a window already has that library, the window comes to the front.
At start, the app opens the last library. If that library is not found, the app opens the default library and shows a notice.

To open a library from a terminal, use `--library`. A relative path starts at the working folder.

```sh
essayapp --library ~/Documents/Novel
```

If the folder does not exist, the app shows an error and closes.

### The app folder

The app keeps the recent list, the last library, the language, and the theme outside all libraries.
These values are in `$XDG_DATA_HOME/essayapp-app/app.json`, which is usually `~/.local/share/essayapp-app/app.json`.
All other settings stay in each library.

### Copy or move a library

Close a library before you copy it. A copy of an open library can be incomplete.
Then copy the full folder, and open the copy with **Open library**.

CAUTION: Do not keep a library in a cloud-synced folder or a shared folder.
Do not open a library from two computers. Sync and shared use can damage a library.

If a drive cannot lock files, the app does not open a library on that drive.

## Prerequisites (Ubuntu 24.04)

1. Install the system packages.

   ```sh
   sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev build-essential pkg-config hunspell-en-us hunspell-ar
   ```

2. Install Go 1.22.2.
3. Install Node 22 with nvm. The `Makefile` selects it with `nvm use 22`.
4. Install the Wails CLI v2.12.0. The version must match the library version in `go.mod`.

   ```sh
   GOTOOLCHAIN=local GOBIN="$HOME/.local/bin" go install github.com/wailsapp/wails/v2/cmd/wails@v2.12.0
   ```

5. Make sure that `~/.local/bin` is in `PATH`.

`wails doctor` reports that libwebkit is not found. It checks WebKitGTK 4.0 only, so ignore this line.

## Build

```sh
make deps
make build
```

The program is `build/bin/essayapp`. To run it with live reload, use `make dev`.

`make windows` builds `build/bin/essayapp.exe` for Windows 10 and 11 on x64. You can run it on Linux.

## Try the demo

The demo opens a sample library and starts the app tour. It does not change your own library.
It runs on Linux only.

```sh
make demo DEMO_LANG=en   # English
make demo DEMO_LANG=ar   # Arabic
```

Each run makes a new demo library in `build/demo/`. Close the demo window before the next run.

## Package and install (Ubuntu 24.04)

`make package` builds the app, then writes these files in `build/release/`:

- `essayapp_<version>_amd64.deb`: the Debian package.
- `essayapp-<version>-linux-amd64`: the program file.
- `SHA256SUMS`: the checksums of the two files. To check them, run `sha256sum -c SHA256SUMS` in that folder.

The package needs `hunspell-ar`, which is in the `universe` repository.
If `universe` is off, turn it on before you install.

```sh
sudo add-apt-repository universe
sudo apt update
sudo apt install ./build/release/essayapp_*_amd64.deb
```

The app then shows in the application menu. To remove it, run `sudo apt remove essayapp`.
An install, an update, and a removal do not change your essays.

To run the app with no install, run the program file.
It uses the same library as the installed app.
It needs `libwebkit2gtk-4.1-0` (2.44 or later), `libgtk-3-0t64`, `hunspell-en-us`, and `hunspell-ar`.

## Export and import

- To export the open essay, press `Control+Shift+E`. The formats are DOCX, HTML, PDF, Markdown, and plain text.
- The dialog can add the topic, the outline, and the notes. PDF export is on Linux only.
- To import files, press `Control+O`. The app reads `.md`, `.markdown`, `.txt`, and `.docx` files.
- Each file becomes a new essay. A report names what the app left out and each file that it could not read.

Export and import do not use the network.

## Test

- `make test` builds the app, then runs the frontend tests and the Go tests.
- `make check` does the same and also runs the Svelte type check.

The build must run before the tests, because it writes `frontend/wailsjs/` and `frontend/dist/`.

## Performance checks

`make sample-library` writes 1,000 essays and one 20,000-word essay.
It refuses the real data folder and a library that is not empty.
Give it a scratch folder, then start the app with the same folder.

```sh
dir=$(mktemp -d)
make sample-library XDG_DATA_HOME="$dir"
XDG_DATA_HOME="$dir" build/bin/essayapp
```

## Documents

The specification, plan, and check results are in `specs/001-writing-core/`.

## License

essayApp is free software under the MIT License. See `LICENSE`.
The bundled Noto fonts use the SIL Open Font License 1.1 (`frontend/src/assets/fonts/OFL.txt`).
The two Noto Naskh Arabic files have an empty `GPOS` table.
With the original table, WebKitGTK shows some Arabic words too high or too low.
See `frontend/src/assets/fonts/README.md`.

Source: https://github.com/rafikArk/essay-app
