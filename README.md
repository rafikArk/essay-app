# essayApp

<p align="center"><img src="docs/assets/icon/essayapp-256.png" width="128" alt="essayApp icon: a pen nib that draws a line"></p>

![essayApp in the light theme: an English essay with an Arabic phrase](docs/assets/screenshots/essay-en-light.png)

![essayApp in the dark theme with the Arabic interface: an Arabic essay](docs/assets/screenshots/essay-ar-dark.png)

essayApp is an offline writing app for Arabic and English essays. It runs on Linux and Windows.
To install the app on Windows, read [docs/install-windows.md](docs/install-windows.md).
It uses Wails v2, Go, Svelte, and TipTap. The app keeps all essays in one SQLite file:
`$XDG_DATA_HOME/essayapp/library.db`. The default folder is `~/.local/share/essayapp/`.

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
