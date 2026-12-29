---
description: "Tasks for 009 libraries"
---

# Tasks: Libraries

**Input**: `specs/009-libraries/` (spec.md, plan.md, research.md, data-model.md, contracts/, quickstart.md)

**Tests**: Required (constitution IV). In each task with logic, write the test first and see it fail.

**Format**: `[ID] [P?] [Story?] Description`. [P] tasks in one phase can run in parallel. They touch different files and do not depend on each other. A task with no story label serves more than one story.

**Phases**: the plan proposes 6 phases. This file splits them into 10 and adds Phase 11 for older faults, so that each phase has one subsystem, at most 8 tasks, and under 120K tokens of work.

## Rules for each phase

- Read only the contract and research entries that the tasks name.
- `make check` can take long. Run it in the background and write the output to a log file.
- A phase ends with its check task. Commit after the check passes.
- `frontend/wailsjs/` is generated. `make build` makes it. Do not edit it.

## Phase 1: Go foundation

**Goal**: lock, store, folders, names, and instance id work for any library folder.

- [X] T001 [P] Add `ErrUnsupported` to `internal/platform/lock/lock.go` and `internal/platform/lock/lock_windows.go`. Use the error table of research R12. Test the error mapping first in `internal/platform/lock/lock_test.go`.
- [X] T002 Add `AcquireWait(path, wait)` in a new file `internal/platform/lock/wait.go` (research R3, 20 ms pause). Test in `internal/platform/lock/lock_test.go`: success after a release, and `ErrLocked` after the wait.
- [X] T003 [P] Add the pragma `locking_mode(EXCLUSIVE)` first in `fileURI` in `internal/store/store.go` (research R12). Test in `internal/store/store_test.go`: a second `Open` of one file fails, and no `library.db-shm` file exists.
- [X] T004 [US5] Add a read-only open helper (`mode=ro`, `busy_timeout(2000)`) in a new file `internal/store/readonly.go`. Test in `internal/store/store_test.go`: the helper changes no byte of `library.db` and makes no new file. If SQLite makes a new file, use `immutable=1` only when `library.db-wal` does not exist.
- [X] T005 [P] Add `AppDir(getenv)` to `internal/app/datadir.go` and `internal/app/datadir_windows.go` (`<base>/essayapp-app`, research R2). Test with and without the override in `internal/app/datadir_test.go` and `internal/app/datadir_windows_test.go`.
- [X] T006 [P] [US1] Add `Canonical` and `CheckName` in `internal/libraries/name.go` (research R9, R17). `Canonical` must accept a path that does not exist (data-model "Library"). Write table tests first in `internal/libraries/name_test.go`: Arabic names, device names, trailing dots, a link, a missing path.
- [X] T007 Change `InstanceID` in `internal/app/instance.go` (contracts/cli.md "Single instance", signature unchanged). The callers give canonical paths. On Windows, hash the lower-case path and compare without case. Test a link and the Windows rule in `internal/app/instance_test.go`. Also add the `lock.ErrUnsupported` text in English and Arabic to `internal/app/starterror.go`, with a test in `internal/app/starterror_test.go`.
- [X] T008 Check: `make check`, then `GOOS=windows GOARCH=amd64 go vet ./internal/platform/lock ./internal/app`. Fix each test that opens one library file two times.

## Phase 2: App record and settings split

**Goal**: `app.json` holds the recent list, the last library, the language, and the theme (contracts/app-record.md).

- [X] T009 Write the record tests in `internal/libraries/record_test.go`: round trip, missing, damaged, `version` 2 is read-only, unknown keys stay, bad entries drop.
- [X] T010 Add `Load`, `Fresh`, `ReadOnly`, `Shared`, `SetShared`, and the locked write through `exporter.WriteFile` in `internal/libraries/record.go`. `Shared` reads `app.json` again at each call.
- [X] T011 Add `Touch` and `Remove` to `internal/libraries/record.go`. Test first in `internal/libraries/record_test.go`: order, cap of 20, dedupe through a link, `Remove` of the `last` entry clears `last` (a new load then has no `last`), `Remove` of another entry keeps it, two goroutines lose no entry.
- [X] T012 [P] [US5] Add `CarryOver(rec, defaultDB)` in `internal/libraries/carryover.go` (research R5). Under the record lock, write only if the record is still fresh. Test first in `internal/libraries/carryover_test.go`: `ar` and `dark`, bad values, no library, library file unchanged.
- [X] T013 [P] [US5] Add the `Shared` interface and `SetShared(s, rec)` to `internal/settings/service.go` (research R6). `Get` and `Update` use the record for `language` and `theme`. All present tests must pass without a record.
- [X] T014 [US5] Test in `internal/settings/service_test.go`: with a record, shared keys go to the record and other keys to the library. A patch with both kinds and a record failure returns `storage` and writes nothing to the library. Change `internal/settings/service.go` until the test passes.
- [X] T015 Check: `make check`.

## Phase 3: Start and process model

**Goal**: `main` picks the library before the window opens (research R7, contracts/cli.md). US2 and `--library` of US3 work.

- [X] T016 [P] [US2] Add `ParseArgs`, `ResolveStart`, `Start`, and `StartNotice` in `internal/libraries/start.go` (contracts/cli.md, research R19). The default library always gets `create` true. If `last` is the default library, there is no notice. Add `NoticeArgs` and `ParseNotice` (contracts/cli.md "Notice hand-off"), with a round-trip test. Write one test for each table row first in `internal/libraries/start_test.go`.
- [X] T017 [P] [US1] Add `Launch(args)` in `internal/app/launch.go`, `internal/app/launch_unix.go`, and `internal/app/launch_windows.go` (contracts/cli.md "Process start"). Cut the ` (deleted)` suffix. Test the argument list first in `internal/app/launch_test.go`.
- [X] T018 [P] Add `WebviewSlot(appDir)` in `internal/app/webview_windows.go` (research R11). Test in `internal/app/webview_windows_test.go`: slot 1 when slot 0 is held. The test runs only on Windows.
- [X] T019 [P] Add `libraryName` and `libraryFolder` to `Info`, and the isolated library name to `SetWindowTitle`, in `internal/app/app.go` (research R18). Update the tests in `internal/app/app_test.go` first.
- [X] T020 Change `main.go` to the order of contracts/go-bindings.md "`main.go` order", steps 1 to 8, without the `Libraries` service. Keep two default folders: the folder of `app.DataDir` (the default library) and the folder without `XDG_DATA_HOME` (only for `InstanceID`). Give canonical paths. `Touch` only after success and not on a fallback. `settings.SetShared` comes before `settings.Attach`. On a fallback, append `libraries.NoticeArgs` to `os.Args` before `wails.Run`. Windows uses `app.WebviewSlot`.
- [X] T021 [US3] Make `stopWithError` use the record language in `main.go`. Add the create question (research R13) in `main.go`. Put its English and Arabic text in `internal/app/starterror.go`, with a test in `internal/app/starterror_test.go`. "No" exits with code 0.
- [X] T022 Check: `make check`, then `GOOS=windows GOARCH=amd64 go vet . ./internal/app`.

## Phase 4: Libraries service (Go)

**Goal**: the bound service of contracts/go-bindings.md "`libraries.Service`".

- [x] T023 [US3] Add `New`, `Attach`, `Launcher`, `List`, `Current`, `StartNotice`, and `ShowNotice` in `internal/libraries/service.go` (research R16). The default library is always `available` or `open`. Test first in `internal/libraries/service_test.go`: parallel `stat`, 1 s limit with a slow fake, order, no repeat of the default library, and `ShowNotice` changes `StartNotice()` (an empty `kind` does not).
- [x] T024 [P] [US4] Rename `openInBrowser` to `openPath` and export `OpenPath(path)` in `internal/app/openlink.go`, `internal/app/openlink_unix.go`, and `internal/app/openlink_windows.go` (research R21). Update `internal/app/openlink_unix_test.go`.
- [x] T025 [US3] Add `Inspect` and `ChooseFolder` to `internal/libraries/service.go`. `ChooseFolder("")` starts in the user home folder. Test the three kinds and the current folder first in `internal/libraries/service_test.go`.
- [x] T026 [US1] Add `Create` and `Open` to `internal/libraries/service.go`, with a fake launcher in the tests. Test first: name errors, `conflict`, `not_found`, removal of the made folder after a start failure, `--create` only after a confirmation. `Open` of the default library always passes `--create`.
- [x] T027 [US4] Add `Remove` and `ShowInFileManager` to `internal/libraries/service.go`. Test first: no file change, default and current library refused with `invalid_input`.
- [x] T028 Make and bind the service in `main.go`. Give it the launcher `app.Launch` and the opener `app.OpenPath`. Call `libraries.Attach` last. In `OnSecondInstanceLaunch`, call `libraries.ShowNotice` with `libraries.ParseNotice(data.Args)` after `app.Focus`. Run `make build` to make `frontend/wailsjs/go/libraries/`.
- [x] T029 Check: `make check`.

## Phase 5: Switcher menu (frontend)

**Goal**: the switcher at the bottom of the library pane and `Ctrl+Alt+O` (contracts/switcher-ui.md). The pane stays open after the menu closes.

- [x] T030 [P] Add the wrappers in `frontend/src/lib/api/libraries.ts`, and `libraryName` and `libraryFolder` to `Info` in `frontend/src/lib/api/index.ts`. Add the `Libraries` mock in `frontend/src/lib/tour/mockApp.ts` and its `vi.mock` of `wailsjs/go/libraries/Service` in `frontend/src/lib/tour/mockBindings.ts`. Test in `frontend/src/lib/api/libraries.test.ts`.
- [x] T031 [P] Add all `libraries.*` keys, `settings.libraryName`, and `settings.libraryFolder` of contracts/switcher-ui.md to `frontend/src/lib/i18n/en.json` and `frontend/src/lib/i18n/ar.json`.
- [x] T032 [P] Add `MenuItem.detail` to `frontend/src/lib/components/Menu.svelte`: second line, `<bdi dir="ltr">`, path cut in the middle. Test first in `frontend/src/lib/components/Menu.test.ts`.
- [x] T033 [US3] Add `frontend/src/lib/components/LibrarySwitcher.svelte` as the last child of `frontend/src/lib/components/Sidebar.svelte`: button, both menu sets, checked item, "Not found", open of an available entry with the toast, Show in file manager. Test first, in English and Arabic, in `frontend/src/lib/components/LibrarySwitcher.test.ts`. Add the service mock to each other test that renders `Sidebar.svelte` or `App.svelte`.
- [x] T034 [US3] Add `app.librarySwitcher` (`Control+Alt+O`) to `frontend/src/lib/shortcuts.ts`. Add the handler to `frontend/src/App.svelte`: no open dialog, open the pane if closed, then open the menu (research R14). Test first in `frontend/src/lib/shortcuts.test.ts` and `frontend/src/App.test.ts`.
- [ ] T035 Check: `make check`.

## Phase 6: Dialogs, notice, and About (frontend)

**Goal**: all flows of contracts/switcher-ui.md work.

- [x] T036 [P] [US1] Add `frontend/src/lib/components/NewLibraryDialog.svelte`: name, location, full target path, `libraries.syncWarning`, field errors. Test first in `frontend/src/lib/components/NewLibraryDialog.test.ts`.
- [x] T037 [P] [US4] Add `frontend/src/lib/components/RemoveLibrariesDialog.svelte`. Test first in `frontend/src/lib/components/RemoveLibrariesDialog.test.ts`.
- [x] T038 [US3] Connect the flows in `frontend/src/lib/components/LibrarySwitcher.svelte`: New library, Open library, create confirm with `ConfirmDialog`, not-found dialog, Remove from list. Test first in `frontend/src/lib/components/LibrarySwitcher.test.ts`.
- [x] T039 [P] [US2] Show the start notice in a `Banner` with a Close button in `frontend/src/App.svelte`. Read it again at each `libraries:notice` event, and test that case. Test first in `frontend/src/App.test.ts`.
- [x] T040 [P] Add the Library and Location rows to About in `frontend/src/lib/components/Settings.svelte`. Test first in `frontend/src/lib/components/Settings.test.ts`.
- [x] T041 [P] Add `app.librarySwitcher` to `docs/design/ui-shortcuts.md`, and the switcher, `MenuItem.detail`, and the dialogs to `docs/design/components.md`.
- [x] T042 Check: `make check`.

## Phase 7: User documents

- [X] T043 [P] Add to `README.md`: libraries, the app folder, the sync warning, "close a library before you copy it", and `--library`.
- [X] T044 [P] Add to `docs/install-windows.md`: the app folder, the WebView2 slots, the old `webview2` folder note, the sync warning, and "close a library before you copy it".
- [X] T059 [P] Add gallery sections for the switcher menu and the library dialogs in `frontend/src/gallery/Gallery.svelte` (`docs/design/components.md` "Gallery").
- [X] T045 Check: `make check`.

## Phase 8: Linux walk, English

**Needs**: a Linux display. If the agent cannot control the window, a person does the rows. Set a scratch `XDG_DATA_HOME` as quickstart "Prerequisites" tells.

- [X] T060 [US2] Align the library name line to the start of the menu in `frontend/src/lib/components/Menu.svelte` (coordinator fix). Test in `frontend/src/lib/components/Menu.test.ts`.
- [X] T046 [US1] Run quickstart rows 1 to 6 in English. Add the result of each row to the Log of `specs/009-libraries/coordination.md`.
- [X] T047 [US3] Run quickstart rows 7, 9 to 13, and 20 in English. Make sure that another library shows its window in less than 3 s (SC-003). Record the results in `specs/009-libraries/coordination.md`.
- [X] T048 [US4] Run quickstart rows 14 to 18, 21, 23, and 24 in English. Record the results in `specs/009-libraries/coordination.md`.
- [X] T049 Fix each failed row, with a test first where logic is at fault. Then run `make check`.

## Phase 9: Linux walk, Arabic and upgrade

**Needs**: as Phase 8.

- [X] T050 Run quickstart rows 1 to 7, 9 to 18, 20, 21, and 23 with the interface in Arabic, and the "Arabic rows" text. Record the results in `specs/009-libraries/coordination.md`.
- [X] T051 [US5] Run quickstart row 19: build the `v0.1.1` tag in a scratch `git worktree`, set Arabic and dark, then start the new build. Record the result in `specs/009-libraries/coordination.md`.
- [X] T052 Fix each failed row, with a test first where logic is at fault. Then run `make check`.

## Phase 10: Windows and hardware checks

**Needs a person or a Windows runner.** A Windows runner can do only T053. The focus, WebView2 slot, and USB rows need a person.

- [X] T053 Run `make windows`. Then start `.github/workflows/build-test-release.yml` by hand on the branch, only if the user approves the push. Its Windows job must pass `go test ./...`. Done: CI run 52452753230 passed on 29ed5c9.
- [ ] T054 Person, Windows: run quickstart rows 1, 3, 6, 7, 9, 11, 14, 15, 17, and 21. Record the results in `specs/009-libraries/coordination.md`. Waits for a person: see `person-checks.md`.
- [ ] T055 Person, Windows: check focus, rows W1 and W2. If W2 fails, apply the fallback of research R10 in `internal/app/app.go`. Waits for a person: see `person-checks.md`.
- [ ] T056 Person, Windows: check the WebView2 slots, row W3, and the network share, row W5. Waits for a person: see `person-checks.md`.
- [ ] T057 Person, USB drive: run rows 8 and 22 on Linux and row W4 on Windows. Run row 8 in English and in Arabic. Record the results in `specs/009-libraries/coordination.md`. Waits for a person: see `person-checks.md`.
- [X] T058 Check: `make check`. If a person check changes code, run it again.

## Phase 11: older faults found in the 009 walks

**Needs**: as Phase 8. These faults are older than 009 (`checkpoint-phase9.md`). The three fix tasks can run in parallel.

- [x] T061 [P] Fix the cut essay list heading "المميزة بنجمة" (`library.starred`). It is cut at the default window width, 1100 px, where the list pane is 264 px. Let the heading fit or wrap in `frontend/src/lib/ui/PaneHeader.svelte`. Check 800 px, 1023 px, and 1100 px, in ar and en. Test first in `frontend/src/lib/ui/PaneHeader.test.ts` (new file if none exists). The test checks the style rule, because jsdom has no layout. Update "Pane header" in `docs/design/components.md` if it becomes false.
- [x] T062 [P] Stop the white moment when a new window opens in the dark theme, on Linux and Windows. Set Wails `BackgroundColour` in `main.go` before `wails.Run`. Use `--color-surface-page` from `frontend/src/lib/styles/themes.css`. Take the theme from the app record (`Record.Shared`). If the theme is not `light` or `dark`, use the system scheme from `theme.Watch`. Windows gives no scheme there, so it keeps the light color. Put the color choice in `internal/app/windowcolor.go`, with a test first in `internal/app/windowcolor_test.go`. Check a new dark window on Linux. A person must check it on Windows.
- [x] T063 [P] Remove the raw `ESSAY:storage:` text from the start error dialog. In `internal/app/starterror.go`, `app.StartErrorText` must show the translated text for `storage` and `storage_full`, in en and ar. Use the text of `error.storage` and `error.storage_full` in `frontend/src/lib/i18n/en.json` and `ar.json`. Keep the reason from `apperr.Error.Detail`, without the prefix. Test first in `internal/app/starterror_test.go`.
- [x] T064 Check: `make check`.

## Dependencies

- Phases run in order: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10. Phase 7 can run at the same time as Phase 8.
- Phase 10 needs Phase 6. It does not need Phases 8 and 9.
- Phase 11 needs Phase 9. It does not need Phase 10.

## Parallel work in each phase

| Phase | [P] tasks |
|---|---|
| 1 | T001, T003, T005, T006 |
| 2 | T012, T013 |
| 3 | T016, T017, T018, T019 |
| 4 | T024 |
| 5 | T030, T031, T032 |
| 6 | T036, T037, T039, T040, T041 |
| 7 | T043, T044 |
| 11 | T061, T062, T063 |

## Story coverage

| Story | Priority | Tasks | Independent test |
|---|---|---|---|
| US1 new library | P1 | T006, T017, T026, T036, T046 | Quickstart rows 3 to 5 |
| US2 last library | P1 | T016, T039, T047 | Quickstart rows 7 and 8 |
| US3 open library | P2 | T021, T023, T025, T033, T034, T038, T047 | Quickstart rows 6, 9 to 11, 20 |
| US4 recent list | P3 | T024, T027, T037, T048 | Quickstart rows 14 to 16 |
| US5 language and theme | P2 | T004, T012, T013, T014, T051 | Quickstart rows 17 to 19 |

## Strategy

- The MVP is US1 and US2: Phases 1 to 6. The plan layers cross the stories, so the writer can see no story before Phase 5.
- Do not release before Phase 10 passes.
