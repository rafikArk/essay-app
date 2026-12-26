# Walk log: 004 Import, Export, and Packaging

## Phase 0a: Windows code and tests (US5)

### Open: checks that need Windows

Linux cannot run the Windows tests. On Linux, the Windows files and tests only compile.

The first CI run (Phase 0b) must check these items:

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
