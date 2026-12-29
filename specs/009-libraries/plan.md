# Implementation Plan: Libraries

**Branch**: `009-libraries` | **Date**: 2026-12-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/009-libraries/spec.md`

## Summary

A library becomes a folder that holds `library.db`. The present data folder stays the default library. A new app folder next to it holds `app.json`: the recent libraries, the last library, the language, and the theme. One process opens one library, as today. To open another library, a window starts the same binary again with `--library <folder>`. The per-library single-instance id brings an open library to the front. A switcher at the bottom of the library pane (`Ctrl+Alt+O`) gives New library, Open library, the recent list, Show in file manager, and Remove from list. Decisions and rejected options: [research.md](research.md).

## Technical Context

**Language/Version**: Go 1.22 (`go.mod`), TypeScript 5.9, Svelte 5.63

**Primary Dependencies**: Wails v2.12, modernc.org/sqlite v1.36, golang.org/x/sys. No new dependency.

**Storage**: one SQLite file for each library, no migration. New JSON record `app.json` in the app folder ([contracts/app-record.md](contracts/app-record.md)). The store adds the pragma `locking_mode(EXCLUSIVE)` ([R12](research.md)).

**Testing**: `go test -tags webkit2_41 ./...`, Vitest (`npm run test`), `npm run check`, manual rows in [quickstart.md](quickstart.md) on Linux and Windows

**Target Platform**: Linux (Ubuntu 24.04, WebKitGTK 4.1) and Windows 10 and 11 x64 (WebView2)

**Project Type**: desktop app (Wails: Go backend, Svelte frontend)

**Performance Goals**: another library shows its window in less than 3 s on a local disk (SC-003). The switcher menu opens in less than 1 s, also with a slow network entry ([R16](research.md)).

**Constraints**: no network (FR-029). No data move for the default library (FR-003). No library without a confirmation (SC-006). One process for each library. Each service attaches to `lib.Store` one time in `OnStartup`. The 2-second save guarantee stays (FR-030).

**Scale/Scope**: at most 20 recent entries. About 16 Go files and 10 frontend files change or are new. About 25 new i18n keys in each language.

## Constitution Check

*Gate: checked before Phase 0 research and again after the Phase 1 design.*

| Principle | How 009 meets it | Status |
|---|---|---|
| I. Offline and private | No network call. The record holds paths, times, language, and theme, and stays in the app folder. `xdg-open` and `ShellExecute` open a local folder. But the text "all user data stays in the local library" does not cover a record outside all libraries. | Pass (amendment 1.2.0) |
| II. Arabic and English are equal | All new text in `en.json` and `ar.json`. The switcher, its dialogs, and the banner use logical CSS and mirror. Paths sit in `<bdi dir="ltr">`. The title isolates each part. Quickstart runs in both languages. The native folder dialog and the command-line question follow the system language ([R13](research.md), [R20](research.md)). | Pass |
| III. The writer writes | No text generation. A new library gets the present welcome essay. | Pass |
| IV. Test-first for logic | Tests come first for the record, the carry-over, the lock, the store pragma, the start choice, the name check, the instance id, and the settings split ([contracts/go-bindings.md](contracts/go-bindings.md) "Tests"). Each phase ends with `go test ./...`, the frontend tests, and a build. | Pass |
| V. Simple and self-contained | One binary that starts itself. No helper program, no new package dependency. `exporter.WriteFile` and the `lock` package are reused. `AllowSetForegroundWindow` comes from `user32.dll` through `x/sys/windows`, no cgo. | Pass |
| VI. Original design | The switcher uses the 005 `Menu` and tokens. No asset, name, or layout from Obsidian or another product. | Pass |
| Constraint: target | Linux and Windows get the same behavior. Each platform file (`launch_*.go`, `lock*.go`, `datadir*.go`) has its own test. Phase 6 runs the Windows rows. | Pass |
| Constraint: data | Each library has one SQLite library file and autosave. The record is a second, small data file outside all libraries. | Pass (amendment 1.2.0) |

### Constitution amendment

The spec reads "one SQLite library file" as one file for each library. The plan agrees that the intent holds: each library is still one SQLite file. Two texts still read as a conflict:

- Principle I says "All user data stays in the local library". The record is outside all libraries.
- The data constraint says "one SQLite library file". The app can now have many, and it has one JSON record.

**Amendment applied.** The user approved it on 2026-12-28. The constitution is now 1.2.0. It is a MINOR change, because it widens a constraint. Applied text:

- Principle I, line 2. Old: "All user data stays in the local library on the machine of the user." New: "All user data stays on the machine of the user, in its libraries and in the app record."
- Constraints, "Data". Old: "Data: one SQLite library file. Autosave. No data loss on crash: every edit is in the library within 2 seconds." New: "Data: each library is one folder with one SQLite library file. One small app record outside all libraries keeps the known libraries, the language, and the theme. Autosave. No data loss on crash: every edit is in the library within 2 seconds."
- Sync Impact Report: "Version change 1.1.0 -> 1.2.0 (MINOR: the data constraint allows many libraries and one app record). Reason: feature 009. Templates: no change."

**Post-design check**: the design files hold no other violation. Amendment 1.2.0 covers the one entry in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/009-libraries/
├── plan.md              # this file
├── research.md          # R1–R24: decisions and rejected options
├── data-model.md        # folders, record, entries, state changes
├── quickstart.md        # end-to-end checks, Linux and Windows
├── contracts/
│   ├── go-bindings.md   # Libraries service, changed Go API, tests
│   ├── cli.md           # arguments, start choice, process start, instance ids
│   ├── app-record.md    # app.json format, write, carry-over
│   └── switcher-ui.md   # switcher, dialogs, shortcut, text
└── tasks.md             # /speckit-tasks output (not made by this command)
```

### Source Code (repository root)

```text
main.go                                   # start order, WebView2 slot, bind Libraries
internal/
├── libraries/                            # new
│   ├── record.go, record_test.go         # app.json, lock, Touch, Remove, shared values
│   ├── carryover.go, carryover_test.go   # read-only read of the default library
│   ├── start.go, start_test.go           # ParseArgs, ResolveStart
│   ├── name.go, name_test.go             # CheckName, Canonical
│   └── service.go, service_test.go       # bound Libraries service
├── app/
│   ├── app.go                            # Info fields, SetWindowTitle with library name
│   ├── datadir.go, datadir_windows.go    # + AppDir
│   ├── instance.go                       # canonical input (signature unchanged)
│   ├── launch_unix.go, launch_windows.go # new: detached start of the binary
│   ├── webview_windows.go                # new: WebView2 slot
│   ├── openlink*.go                      # openInBrowser renamed openPath
│   └── starterror.go                     # ErrUnsupported text
├── platform/lock/lock.go, lock_windows.go # ErrUnsupported, AcquireWait
├── settings/service.go                   # SetShared, Get and Update routing
└── store/store.go                        # locking_mode(EXCLUSIVE), read-only open helper
frontend/src/
├── App.svelte                            # Ctrl+Alt+O, start notice banner
└── lib/
    ├── shortcuts.ts                      # app.librarySwitcher
    ├── api/libraries.ts                  # new wrappers
    ├── components/LibrarySwitcher.svelte # new
    ├── components/NewLibraryDialog.svelte, RemoveLibrariesDialog.svelte # new
    ├── components/Menu.svelte            # MenuItem.detail
    ├── components/Sidebar.svelte         # switcher at the bottom
    ├── components/Settings.svelte        # About: name and folder
    ├── i18n/en.json, ar.json             # libraries.* keys
    └── tour/mockApp.ts                   # Libraries mock
docs/design/ui-shortcuts.md, docs/design/components.md, README.md, docs/install-windows.md
```

**Structure Decision**: the present Wails layout. One new Go package `internal/libraries` for the record and the start logic ([R22](research.md)). Platform code stays in `internal/app` and `internal/platform/lock`.

## Phases

Each phase ends with `go test -tags webkit2_41 ./...`, `npm run check`, `npm run test`, and `make build`. Each phase has at most 8 tasks. Tests come first in each task that has logic.

[tasks.md](tasks.md) splits these 6 phases into 10, one subsystem for each phase. It controls the order of the work.

### Phase 1: Foundation (Go, test-first)

1. `lock`: `ErrUnsupported` with the error table of [R12](research.md), on Linux and Windows. Tests.
2. `lock`: `AcquireWait`. Tests for success after release and for the timeout.
3. `store`: `locking_mode(EXCLUSIVE)` first in the pragmas. Test: a second open fails, no `-shm` file. Run all Go suites and fix any test that opens one file two times.
4. `store`: read-only open helper for the carry-over (`mode=ro`, busy timeout 2 s). Test: no file changes.
5. `app.AppDir` on Linux and Windows. Tests with and without the override.
6. `libraries.Canonical` and `libraries.CheckName`. Table tests, with Arabic names, device names, and a link.
7. `app.InstanceID` with canonical input: tests for a link and for Windows case. `StartErrorText` text for `ErrUnsupported` in both languages.

### Phase 2: App record and settings split

1. Record tests: round trip, missing, damaged, `version` 2, unknown keys kept.
2. `libraries.Load` and the locked write through `exporter.WriteFile`.
3. `Touch` and `Remove`: order, cap of 20, dedupe, `last` rules. Test: two goroutines lose no entry.
4. `CarryOver` from a test library (`ar`, `dark`, bad values, no library). Test: the library file does not change.
5. `settings.SetShared`: `Get` and `Update` route language and theme to the record. All present settings tests pass without a record.
6. Settings test: a patch with both kinds and a record write failure writes nothing to the library.

### Phase 3: Start and process model

1. `ParseArgs` and `ResolveStart`: one test for each row of [contracts/cli.md](contracts/cli.md).
2. `app.Launch` on Linux (`Setsid`, `Wait` goroutine) and Windows (`AllowSetForegroundWindow`, `CREATE_NEW_PROCESS_GROUP`). Test of the argument list. The ` (deleted)` suffix rule.
3. `app.WebviewSlot` (Windows). Test: slot 1 when slot 0 is held.
4. `main.go`: the start order of [contracts/go-bindings.md](contracts/go-bindings.md). Open in `main`, the fallback with the notice, the ask or the error in `OnStartup`, `Touch` after success, `SetShared` before `settings.Attach`. All other `Attach` calls stay as they are.
5. `App.Info` gets `libraryName` and `libraryFolder`. `App.SetWindowTitle` adds the library name with isolates. Tests.
6. `stopWithError` and the create question use the language of the record.
7. Manual check on Linux: quickstart rows 1, 7, 8, 11, 12, 13, 24.

### Phase 4: Libraries service and frontend API

1. `Service.List`, `Current`, and `StartNotice`, with the parallel `stat` and the 1 s limit. Tests with a slow fake.
2. `Inspect` and `ChooseFolder`. Tests for the three kinds and for the current folder.
3. `Create` and `Open` with a fake launcher. Tests: name errors, `conflict`, removal of the made folder on a start failure, `--create` only after a confirmation.
4. `Remove` and `ShowInFileManager` (`openPath` rename). Tests: no file change, default and current refused.
5. Bind the service in `main.go`. Make the Wails bindings again (`frontend/wailsjs`).
6. `lib/api/libraries.ts` and the `Libraries` mock in `lib/tour/mockApp.ts`. Tests.

### Phase 5: Switcher UI

1. Registry entry `app.librarySwitcher` (`Control+Alt+O`), `App.svelte` key handler that opens the pane first. Registry and handler tests.
2. `MenuItem.detail` in `Menu.svelte`, with the path cut in the middle. Tests.
3. `LibrarySwitcher.svelte` at the bottom of `Sidebar.svelte`: items, states, checked item, flows. Tests in English and Arabic.
4. `NewLibraryDialog.svelte` with the sync warning and the field errors. Tests.
5. Open flow: the create confirm, the not-found dialog, and `RemoveLibrariesDialog.svelte`. Tests.
6. Start notice banner and the About rows in `Settings.svelte`. Tests.
7. All `libraries.*` keys in `en.json` and `ar.json`. Update `docs/design/ui-shortcuts.md` and `docs/design/components.md`.

### Phase 6: Documents and platform checks

1. README: libraries, the app folder, the sync warning, "close a library before you copy it", `--library`.
2. `docs/install-windows.md`: the app folder, the WebView2 slots, the old `webview2` folder note.
3. Linux run of all quickstart rows in English and in Arabic.
4. Upgrade check (quickstart row 19) from the v0.1.1 build.
5. `make windows` and the Windows rows W1–W5. If W2 fails, apply the fallback of [R10](research.md).
6. USB rows 8 and 22 on Linux and W4 on Windows.

## Specifier defaults kept

The plan keeps all five specifier defaults of the spec "Assumptions". No constitution rule or code fact stops one.

1. The default library name is its folder name ("essayapp").
2. A language or theme change applies to the window where the writer makes it. Other windows use it at their next start. `Settings.Get` reads the record at each call, so a reload of another window also takes it.
3. A new library acts as a new installation for guide notes and the tour offer. These keys stay in the library table.
4. The recent list keeps at most 20 entries.
5. The last library is the one opened most recently. A window close does not change it.

## Risks

- **WebView2 slot reuse**: a new process can take a slot while the old browser process still shuts down. Today a quick close and reopen of the app has the same case. Row W3 checks it.
- **Focus on Wayland**: GNOME can show "essayApp is ready" in place of a raise ([R10](research.md)).
- **Exclusive SQLite mode**: an outside tool cannot read a library while the app has it open. The lock file already stops the repo tools. A carry-over while a new-version window holds the default library reads `system` values. This case needs a missing record and an open window at the same time.
- **Shared WebKitGTK cache**: all Linux processes use `~/.cache/essayapp/`. The 007 demo already runs next to the app with the same cache.
- **Drive letters on Windows**: a USB drive that comes back with a new letter shows as "Not found". The writer opens it again.
- **`AltGr` on Windows**: `AltGr+O` on some layouts opens the switcher ([R14](research.md)).

## Answered questions

The user answered both on 2026-12-28.

1. The constitution amendment is approved and applied (1.2.0).
2. The shortcut is `Ctrl+Alt+O`. It opens the library pane when the pane is closed. The pane stays open after the menu closes.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| A data file (`app.json`) outside all libraries, and many SQLite library files | User decisions 2 and 7: a record outside all libraries, shared language and theme | Language and theme in each library breaks decision 7. A record in the default library breaks decision 2. Amendment 1.2.0 is applied. |
