# Checkpoint: Phase 3 (start and process model)

**State**: T016 to T022 are done (last code commit f92ed36). `make check` passed. `GOOS=windows GOARCH=amd64 go vet . ./internal/app` passed. Phase 4 is not started.

**Results**: Vitest 2287 tests in 151 files passed. Go: 591 passes with subtests, 3 skips, 0 failures.

**Smoke test** (Xephyr, scratch `XDG_DATA_HOME`): default start, `--library --create`, start with the last library, fallback for a missing last library, create question, missing `--library` folder, and `--library` with no value. No button in a dialog was clicked.

## Agent choices

- `bindings.go` and `nobindings.go` set `generatingBindings`. `wails build` runs `main` to read the bound types. Without this, each build opens the real library and writes the real app record.
- A `libraries.Load` error goes to the log. The app then runs with no record: no `Touch`, no `SetShared`, and language and theme stay in the library.
- `ResolveStart` accepts a nil record. `Start.Err` holds the reason for a `--library` folder that is not there.
- `Start.Fallback(defaultDir, err)` gives the fallback after a failed open of the last library.
- The default library has no question, also with `--library` and no `--create`.
- `webview_windows.go` and `webview_other.go` in package `main` hold the platform split for `app.WebviewSlot`.

## Notes for Phase 4

- `main.go` keeps the start notice in `chosen.start.Notice`. Give it to `libraries.New`. Add `libraries.ShowNotice` to `OnSecondInstanceLaunch`.
- `chosen.record` can be nil. The `Libraries` service must accept this.
- `libraries.HasLibrary(folder)` tells that a folder holds a library.
- `app.Launch` takes the arguments only, for example `[]string{"--library", folder, "--create"}`.
- The frontend `Info` type does not have `libraryName` and `libraryFolder` yet.

## Open

- `TestWebviewSlot` runs only on Windows. No run has executed it. Only `go vet` checked it.
- `tools/demo/run.sh` checks only `main.go` in the root for a rebuild, not the new root files.
