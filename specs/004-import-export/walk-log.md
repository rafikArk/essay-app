# Walk log: 004 Import, Export, and Packaging

## Phase 0a: Windows code and tests (US5)

### Open: checks that need Windows

Linux cannot run the Windows tests. On Linux, the Windows files and tests only compile.

The first CI run must check these items. It needs the GitHub repository of the user.

- [ ] `go test ./...` passes on Windows.
- [ ] A second `Acquire` of the library lock gives `ErrLocked` (`lock_windows.go`).
- [ ] `DataDir` gives `%LOCALAPPDATA%\essayapp` (`datadir_windows_test.go`).
- [ ] SQLite opens the library from a path with a drive letter (`store.fileURI`).
- [ ] `spell.Status` reports both languages as available (`spell_windows_test.go`).
- [ ] The crash test (`crash_test.go`) passes with the Windows process kill.

A person on real Windows 10 or 11 must check these items:

- [ ] The app starts and makes the library in `%LOCALAPPDATA%\essayapp`.
- [ ] A second start brings the first window to the front.
- [ ] An IPv6 link such as `http://[::1]:8080/a` opens in the default browser (`ShellExecute`). No test covers this call.
- [ ] With an Arabic display language and no `LANG` variable, the interface is Arabic.
- [ ] With the theme setting "system", the app follows a change of the Windows theme while it runs.
- [ ] No missing-dictionary banner shows. The WebView2 spell checker marks words in both languages.

### Risk K10: the WebView2 spell checker

`spell.Status` reports `Available: true` on Windows. It does not ask Windows which dictionaries exist.
WebView2 picks its languages from Windows and Edge, not from the essay.
Without the language pack, the app shows no banner and marks no words.
The menu can lack "Ignore" or "Add to dictionary" (001 FR-042). `contextMenu.ts` did not change.
A person must check the menu items on Windows.

### Deviations from the plan

- `internal/store/store.go`: the old data source gave `file://C:...` for a Windows path. SQLite reads `C:...` there as a host and refuses it. The new `fileURI` gives `file:///C:/...`.
- `tools/samplelib`: the tool no longer calls `app.DataDir`. On Windows, `DataDir` ignores `XDG_DATA_HOME` and gives the real library.
- `TestPathWithURICharacters`: on Windows, the folder name has no `?`, because Windows does not permit it.

## Phase 0b: build, workflow, and docs (US5)

### Gate results (2026-12-26, Linux)

| Check | Result |
|---|---|
| `make check` | Passed. `svelte-check`: 0 errors, 2 warnings. Vitest: 512 tests passed. All Go packages passed (cached results). |
| `GOOS=windows go vet ./...` | Passed. |
| `make windows` | Passed. `build/bin/essayapp.exe` is PE32+ x86-64, 19,513,344 bytes (18.6 MiB). |
| `git add --renormalize .` with `.gitattributes` | Changed no file. |

### Gap: the workflow has no `actionlint` check

`actionlint` is not installed on this machine. A YAML parser read `.github/workflows/windows.yml` without error.
The parser does not check the GitHub Actions rules. The first workflow run is the real check.

### Deviation: Go version in the workflow

The plan gives Go 1.22.2. The workflow reads the version from `go.mod`, which says `go 1.22.0`.

### Open: person checks of quickstart "US5"

- [ ] Start `essayapp.exe` on real Windows 10 or 11 (steps 3 to 5).
- [ ] SmartScreen warns for a downloaded file, and "More info", then "Run anyway" starts the app (step 1).
- [ ] Without WebView2, the app opens the download page (step 2).
- [ ] Write one essay in English and one in Arabic, with a quoted term, a footnote, and a link (step 3).
- [ ] With the theme setting "system", the app follows a change of the Windows theme (step 6).
- [ ] Record the Arabic speller result with and without the language pack, and its menu items (step 7).
- [ ] With an Arabic display language, the interface is Arabic (step 8).
- [ ] First workflow run, after the user creates the GitHub repository and pushes.
- [ ] After the first run, a manual start gives the build file and a `v*` tag makes a release.
