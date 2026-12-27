# Tasks: App Tour and Demo (007)

**Input**: `specs/007-app-tour/` (spec.md, plan.md, research.md, data-model.md, contracts/, quickstart.md, coordination.md)

**Tests**: necessary (constitution Principle IV). In each task with logic, write the test first and see it fail.

**Format**: `[ID] [P?] [Story?] description`. `[P]` means: different files, no open dependency, can run at the same time.

## Rules for every task

- Work only in the worktree `.claude/worktrees/007-app-tour`, branch `007-app-tour`.
- No task in Phase 1 to Phase 8 starts before Phase 0 is done.
- No editor menu entry (D112). The Windows build must keep working (D86).
- Add each new message key to `frontend/src/lib/i18n/en.json` and `ar.json` in the same task. The parity test fails on one file alone.
- No new dependency (research R1). No network call (FR-022).
- Each phase ends with `make check` and a commit.
- Grep before you read. Give one agent one phase or one run of a phase.

## Phase 0: Start gate and rebase

**Goal**: 002, 006, 003, and 004 are in the branch. The contracts agree with the merged code.

- [x] T001 Check the start condition. The `coordination.md` of 002, 006, 003, and 004 on `main` must each say that the feature is done. `git log main` must show the four merges. If one is missing, write one line in `specs/007-app-tour/coordination.md` and stop.
- [x] T002 Merge `main` into `007-app-tour` (not a rebase, default (D113)). Keep the files of `specs/007-app-tour/`.
- [x] T003 Run `make check` in the worktree with no 007 code (log in the scratchpad). Record the Go and frontend test counts in `specs/007-app-tour/coordination.md`. If it fails, stop.
- [x] T004 Run the target audit on `specs/007-app-tour/contracts/tour-steps.md`. For each row, find the component file, the place for each `data-tour` id, the open function for `prepare`, and each "Phase 0" key id (and `app.import`) in `frontend/src/lib/shortcuts.ts`. Correct the table. If a step names a key that does not exist, remove the key from the row.
- [x] T005 [P] Find the 006 originality list (`frontend/src/lib/guide/originality.test.ts`) and the 002, 003, 006, and 004 Go APIs that `contracts/demo.md` names. Record paths and signatures under "Phase 0 findings" in `specs/007-app-tour/coordination.md`. Correct `contracts/demo.md` if an API differs.
- [x] T006 Check risk K3. Build the app and run it on a scratch `XDG_DATA_HOME`. Make one essay of each kind (001 text, 002 method data, 003 with a version, 006 guide on). Open each one and compare `revision` and `updated_at` with `sqlite3`. Record the result in `specs/007-app-tour/coordination.md`. Commit.

## Phase 1: Go foundation

**Goal**: the settings keys and the single instance id. All three stories need them.

- [x] T007 Write tests in `internal/settings/service_test.go`: round trip of `tour.position`, `tour.offered`, and `tour.demo`, each `invalid_input` case of `data-model.md`, `TourOffered` false rejected, bad stored JSON gives the default, and each `SetDemo` check of `contracts/go-bindings.md`.
- [x] T008 [P] Write tests in `internal/app/instance_test.go` for `InstanceID(dataDir, defaultDir)`: default folder, other folder, trailing separator, and a Windows path string. Add the Windows path rule case in `internal/app/datadir_windows_test.go`.
- [x] T009 Add `TourPosition`, `DemoMap`, `DemoSet`, the two patch fields, the checks, and `SetDemo` in `internal/settings/types.go` and `internal/settings/service.go` (data-model.md "Settings keys").
- [x] T010 [P] Write `internal/app/instance.go` and call it from `main.go`. `defaultDir` is `app.DataDir` with a `getenv` that gives "" for `XDG_DATA_HOME` (contracts/demo.md "One running copy").
- [x] T011 Run `make build` to make the bindings new. Add the new fields to the settings fixtures and types that fail `npm run check`. Check that `GOOS=windows GOARCH=amd64 go test -c -o /dev/null ./internal/app` compiles. Run `make check` and commit.

## Phase 2: Tour logic (US1)

**Goal**: the step list, placement, state machine, and hold, with no screen.

- [x] T012 [US1] Write `frontend/src/lib/tour/steps.ts` with the types of `data-model.md` "Tour step" and the 22 entries (id, section, targets, keys, empty `prepare`). Test first in `frontend/src/lib/tour/steps.test.ts`: 22 unique ids, the section order, and `keys` that exist in the registry.
- [x] T013 [P] [US1] Write `frontend/src/lib/tour/placeCard.ts` and `placeCard.test.ts`: below, above, inline-end, inline-start, then inside a large target (research R6), middle only with no target, window clamp, and `dir="rtl"`.
- [x] T014 [P] [US1] Write `frontend/src/lib/tour/keySlots.ts` and `keySlots.test.ts`: `{key:<registry id>}` slots filled with `labelOf` (research R17).
- [x] T015 [US1] Write `frontend/src/lib/tour/hold.ts` and `hold.test.ts`: the hold flag, `takeSnapshot()`, and `restoreSnapshot()` for the `ViewSnapshot` of `data-model.md`. The hold ends before the restore.
- [x] T016 [US1] Add the hold rules of `data-model.md` "Hold" to `frontend/src/lib/stores/settings.ts`, `stores/saver.ts`, and the 002 note saver. Tests first: a view patch calls no `settings.Update`, a language or `tour.*` patch does, and a content change stays unsaved.
- [x] T017 [US1] Write `frontend/src/lib/tour/tour.ts` and `tour.test.ts`: the transitions of `data-model.md` (start, next, back, skip section, language, exit, finish), saver flush and no `dialog[open]` before the start, `tour.position` writes, and focus return.
- [x] T018 [US1] Add the start choices to `frontend/src/lib/tour/tour.ts`: resume or start again, the unknown id, the demo auto start at step 1 (`tourDemo` set), and `shouldOffer()` (not offered and no `tourDemo`). Tests first. Run `make check` and commit.

## Phase 3: Tour screens (US1)

**Goal**: the layer, the card, the button, and the banner on the screen.

**Runs**: 3a is T019 (window check). 3b is T020 to T026.

- [x] T019 [US1] Spike risk K1 in WebKitGTK 4.1: a modal `<dialog>`, then an app dialog, then `close()` and `showModal()` on the first. Check that the first one is on top and that `Escape` gives `cancel` only on it. Record the result in `specs/007-app-tour/coordination.md`. If it fails, record the K1 action of plan.md as the design of T023.
- [X] T020 [P] [US1] Add `--color-tour-scrim` (light and dark) and `--z-tour` to the token file of `frontend/src/lib/styles/` and `docs/design/tokens.md`. Add the `tour` icon to `frontend/src/lib/components/icons/` and `docs/design/icons.md` (contracts/tour-ui.md). Run `tools/audit/contrast.py`.
- [X] T021 [US1] Add the area `tour` with `tour.next`, `tour.previous`, and `tour.exit` to `frontend/src/lib/shortcuts.ts` and `docs/design/ui-shortcuts.md`. Add the card, button, popover, banner, and section strings to `en.json` and `ar.json`.
- [X] T022 [US1] Write `frontend/src/lib/tour/TourCard.svelte` and `TourCard.test.ts`: the order of `contracts/tour-ui.md` "Card content", Western digits, no Back on step 1, no "Skip section" in the last section, Finish on step 22, the language toggle, and focus on Next.
- [x] T023 [US1] Write `frontend/src/lib/tour/TourLayer.svelte` and `TourLayer.test.ts`: modal dialog, ring over the box of all targets, `ResizeObserver`, `PageDown`, `PageUp`, `Escape`, live region, reduced motion, re-open over an app dialog (research R3), and the probe element of `contracts/tour-ui.md` "Window checks".
- [x] T024 [US1] Write `frontend/src/lib/tour/TourButton.svelte` with the resume popover and add it to `frontend/src/lib/components/TopBar.svelte` between the shortcut list button and the settings button, with `data-tour="tour-button"`. Capture the top bar at 800x600 in `en` and `ar` (risk K4).
- [x] T025 [US1] Wire `frontend/src/App.svelte`: the tour layer, the offer banner (set `tour.offered` when it shows), and the demo auto start. Test in `frontend/src/App.test.ts`: the banner shows one time, never in the demo, and the demo starts the tour.
- [x] T026 [US1] Add the gallery states of `contracts/tour-ui.md` "New components" to `frontend/src/gallery/Gallery.svelte`. Run `make check` and commit.

## Phase 4: Steps, English text (US1)

**Goal**: all 22 steps point at their target and explain it.

**Independent test**: in a library with content, start the tour and go to step 22 (spec US1).

- [ ] T027 [US1] Add the `data-tour` ids of `contracts/tour-steps.md` "New `data-tour` ids by file" to the components. Write `frontend/src/lib/tour/targets.test.ts`: each target id and fallback id renders.
- [ ] T028 [US1] Write `frontend/src/lib/tour/screens.ts` and its test: one function that sets the full view for a step. It closes each dialog, mode, find bar, and search that the step does not use. Export an open function from a component where the Phase 0 audit says so. No function writes (research R22).
- [ ] T029 [US1] Add `prepare`, fallback, and text (`title`, `body`, `missing`) of steps 1 to 10 to `steps.ts`, `en.json`, and `ar.json`. Follow "Rules for every step" and "Text rules". Write a plain Arabic value. Phase 7 makes it final.
- [ ] T030 [US1] Do the same for steps 11 to 15. Test the own-library fallbacks of steps 11 to 15, and that step 13 opens Rewrite only for a `sentenceRef` with versions.
- [ ] T031 [US1] Do the same for steps 16 to 22, with the `noPdf` variant of step 19 and the `own` variant of step 20. Test both variants. Step 21 never shows the 006 intro.
- [ ] T032 [US1] Write `frontend/src/lib/tour/text.test.ts`: in both languages, each title has at most 6 words, each body and `missing` has 1 to 3 sentences (`lib/text/sentences.ts`), and each `{key:}` id exists.
- [ ] T033 [US1] Write `frontend/src/lib/tour/noWrite.test.ts`: run all 22 steps forward and back on a mock API. No bound write call runs, except `settings.Update` with `tourPosition`, `tourOffered`, or `language` (SC-004, risk K6). Run `make check` and commit.

## Phase 5: Demo seeder (US2)

**Goal**: `tools/demo` makes a library from a manifest and Markdown files.

**Note**: tests use a small fixture in `tools/demo/testdata/`. The real content comes in Phase 6.

- [x] T034 [US2] Write `tools/demo/manifest.go` and `manifest_test.go`: the JSON of `contracts/demo.md` and each rule under "Rules" (paragraph index, sentence one time, outline ids, guide states and step).
- [x] T035 [US2] Write `tools/demo/main.go` and `seed.go`: flags `-out` and `-ui`, the fail-if-exists rule, XDG variables, library open, groups, and essays through the 004 importer with topic, star, and trash. Tests in `seed_test.go`.
- [x] T036 [US2] Add the method data to `tools/demo/seed.go`: outline, links, `sentenceRef` marks, sentence versions, set-aside material, word target, and notes of the three targets. Test that `doc.Sanitize` keeps them.
- [x] T037 [US2] Add to `tools/demo/seed.go`: one named version (origin `writer`), a content change, one automatic version (origin `before_replace_all`), the guide state, and the reading list. Tests first.
- [x] T038 [P] [US2] Write `tools/demo/samples.go` and `samples_test.go`: MD, TXT, and DOCX of the `sample` essay in `DIR/samples/<lang>/` through the 004 writers. The sample essay is not in the library. Each file imports back with no failure.
- [x] T039 [US2] Write `tour.demo` with `settings.SetDemo`, `ui.language` from `-ui`, and `guideIntroSeen` true. Print the exit line of `contracts/demo.md`. Test each `DemoMap` field.
- [x] T040 [US2] Write an end-to-end test in `tools/demo/main_test.go` on the fixture: run the command, open the library, and check groups, essays, method data, versions, guide, and settings. Run `make check` and commit.

## Phase 6: Demo content and command (US2)

**Goal**: `make demo` opens the app on real demo content.

**Independent test**: run `make demo` with an own library present. Check the content and the own library (spec US2).

**Runs**: 6a is T041 to T044. 6b is T045 and T046.

- [x] T041 [US2] Write `tools/demo/content_test.go`: the content checklist of `contracts/demo.md` for each language, plus: the `history` essay holds `searchWord`.
- [x] T042 [P] [US2] Write the English essays and `manifest.json` in `tools/demo/content/en/`. Original text about cities, harbors, walks, and markets (FR-020).
- [x] T043 [P] [US2] Write the Arabic essays and `manifest.json` in `tools/demo/content/ar/`. Write in Arabic. Do not translate word by word (risk K5).
- [x] T044 [US2] Write `tools/demo/originality_test.go` with the 006 list. If the list is in a TypeScript test only, move it to a JSON file that both tests read.
- [ ] T045 [US2] Write `tools/demo/run.sh` (contracts/demo.md, with the open-window check), add the `demo` target and `.PHONY` word to `Makefile`, and add `build/demo/` to `.gitignore`.
- [ ] T046 [US2] Run `make demo DEMO_LANG=en` and `DEMO_LANG=ar` (quickstart "US2" steps 1 to 9). Record the results in `specs/007-app-tour/coordination.md`. Run `make check` and commit.

## Phase 7: Arabic tour (US3)

**Goal**: the Arabic tour is final and mirrored.

**Independent test**: set the interface to Arabic and take the full tour (spec US3).

- [ ] T047 [US3] Rewrite each `tour.*` value in `frontend/src/lib/i18n/ar.json` as natural Arabic (risk K5). Keep the slots and the keys of `en.json`.
- [ ] T048 [P] [US3] Test in `frontend/src/lib/tour/TourCard.test.ts`: the search word and the folder path are in `BidiText`, and the Arabic card mirrors its buttons and toggle.
- [ ] T049 [P] [US3] Test in `frontend/src/lib/tour/tour.test.ts`: the language toggle keeps the step, runs `prepare` again, and opens the demo essays of the new language (FR-016).
- [ ] T050 [P] [US3] Add mirror cases to `frontend/src/lib/tour/placeCard.test.ts` for each target position in `rtl`.
- [ ] T051 [US3] Check the Arabic gallery states of the three tour components in a window. Fix what you find. Run `make check` and commit.

## Phase 8: Window checks and polish

**Goal**: SC-001 to SC-005 have a result.

**Runs**: 8a is T052 to T054. 8b is T055 and T056. 8c is T057 and T058.

- [ ] T052 Add `--library demo` and the states `tour-01` to `tour-22` to `tools/audit/capture.py`, with the probe build and the cover check of `contracts/tour-ui.md` "Window checks".
- [ ] T053 Run the 176 captures in the background, one language and theme at a time, with a log in the scratchpad (SC-003). No command blocks more than 270 seconds.
- [ ] T054 Check the capture report and a sample of the images for each step. Fix each failed state and capture it again. Write the result in `specs/007-app-tour/walk-log.md`.
- [ ] T055 Do quickstart "US1" and "US3" on `make demo`, with the Orca check and the time of one full tour (SC-002). Write each result in `walk-log.md`. Put a step that needs a person on the user review list.
- [ ] T056 Do quickstart "Own library" and "Edge cases" 1 to 4. Compare `sheets`, `notes`, `versions`, and the guide tables with a copy (SC-004). Write each result in `walk-log.md`.
- [ ] T057 [P] Check that the shortcut list shows the area "tour" after the 006 area. Add the section "Try the demo" to `README.md`.
- [ ] T058 Run `make windows` and `make check`. Write the state, the user review list, and quickstart "Edge cases" step 5 (a Windows person check) in `specs/007-app-tour/coordination.md`. Commit.

## Dependencies

- Phase 0 blocks all. Phase 1 blocks Phases 2 and 5.
- US1: Phase 2, then 3, then 4.
- US2: Phase 5, then 6. T046 needs Phase 4 for a useful tour.
- US3: Phase 7 needs Phase 4. It can run at the same time as Phases 5 and 6.
- Phase 8 needs all others.

## Parallel examples

- Phase 2: T013 and T014.
- Phase 6: T042 and T043.
- Phase 7: T048, T049, and T050.
- Across phases: Phase 5 with Phases 2 to 4, after Phase 1. Both sides change no shared file.

## Strategy

First release point: Phases 0 to 4 (US1, the tour on the own library). Then US2 (the demo), US3 (Arabic), and the window checks.
