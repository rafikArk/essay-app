# Coordination: 007 App Tour and Demo

## State

- Spec: done (fdbf76c).
- Plan: done. Files: plan.md, research.md, data-model.md, quickstart.md, contracts/ (tour-steps, tour-ui, demo, go-bindings).
- Tasks: done. tasks.md has 58 tasks (T001-T058) in Phases 0 to 8.
- Analyze: done. Fixes are plan.md defaults 23-28 and the artifacts that they name.
- Implement: done (T001-T058). See "Final state (T058)".

## Start condition

007 builds last (D113 effect 3, D114). No code task starts before:

1. 002, 006, 003, and 004 are merged into `main`, in that order.
2. `main` passes `make check`.

Then Phase 0 rebases `007-app-tour` on `main` and runs the target audit (plan "Start condition and rebase gate").

## Notes for the first implementer

- Start with T001. If a feature is not merged, stop. Do not copy code from a feature branch.
- Run Phase 0 alone. T004 and T005 decide the names that later tasks use.
- Seen on the feature branches at task time. Check each again after the merge:
  - 004 `export.Render(model.Document, format)` and `model.Build` need no save dialog. Use them for the samples. The MD and TXT writers were not there yet.
  - 004 `importer.ImportPaths` and `md.Read` take the title from the first `#` heading.
  - 003 `history.Save` accepts the origins `writer` and `before_replace_all` only.
  - 002 keeps the method pane and editor mode in `stores/ui.ts`, not in settings.
  - `i18n.test.ts` needs the same keys in `en.json` and `ar.json`.

## Notes for the tasker

- At most 8 tasks per phase. The plan "Phases" table gives the count and the content of each phase.
- Phase 0 is a gate. It updates `contracts/tour-steps.md` (cells "Phase 0", `data-tour` places) from the merged code. No other phase starts before it.
- Tests first for: settings keys, `InstanceID`, `placeCard()`, the state machine, the hold, snapshot and restore, key slots, the seeder, and the content checklist.
- The `demo` target goes after the 004 targets `package` and `pdf-check`. Only the `.PHONY` line and the new lines change (contracts/demo.md).
- No editor menu entry (D112). The tour control is a top bar button.
- Windows build must keep working (D86). Phase 8 runs `make windows`.
- Each default is "default (D113)" in plan.md and research.md. No open question.
- Give each implementer agent one phase or less. Tell it to grep before it reads.

## User review list (collect for the user)

- FR-012 change (default 24): a card can cover at most half of a very large target.

- Arabic step text and Arabic demo text (risk K5).
- The `tour` icon shape.
- The 176 tour captures (SC-003).
- Default 8: old libraries see the offer banner one time after the update.

## Phase 0 run (2026-12-27)

- T001: 002, 003, 004, 005, and 006 are merged into `main` (head 1a5e951, last code merge e721391). The open items of 002 to 006 are person checks only. default (D113): they do not block 007.
- T002: `main` merged into `007-app-tour` (285410f), no conflict. default (D113): a merge, not a rebase, as for 003 and 004.
- T003: `make check` passes with no 007 code. Frontend: 133 test files, 2022 tests, svelte-check 0 errors. Go: 29 packages, 268 top-level tests pass (481 with subtests), 3 skip.

## Phase 0 findings

### Originality list (T005)

`frontend/src/lib/guide/originality.test.ts`: the constant `banned` holds 6 regular expressions (the brand, its address, the author in English and Arabic). `plain()` removes U+064B-U+065F and U+0640 first. The test reads `en.json`, `ar.json`, and the guide sources only. default (D113): Phase 6 moves `banned` to a shared JSON file.

### Go APIs for the seeder (T005)

Paths are below `internal/`.

| Part | API |
|---|---|
| Library | `app.DataDir(getenv)` (`app/datadir.go`); `app.OpenLibrary(dataDir) (*Library, error)` takes the lock; `(*Library).Store`, `.Close()` |
| Groups (001) | `library.NewGroups()`, `AttachGroups(g, st)`, `Create(parentID *int64, name)`, `SetStyle(id, color, icon)` |
| Essays (001) | `library.NewSheets()`, `AttachSheets(s, st)`, `Get(id)`, `UpdateMeta(id, MetaPatch{Title, Topic, Lang, WordTarget})`, `SetStarred(id, bool)`, `Trash(id)`, `SaveContent(SaveRequest{ID, BaseRevision, DocJSON, WordCount, CharCount})` |
| Import (004) | `importer.NewService()`, `Attach(s, st, sheets, nil)`, `ImportPaths(paths, groupID, uiLang) (Report, error)` |
| Export (004) | `export/model.Build(sheet, notes, model.Options{Outline, Notes}) (Document, error)`; `export.Render(doc, format) ([]byte, error)` |
| Notes (002) | `notes.New()`, `Attach(s, st)`, `Create(sheetID, Target{Kind, Ref})`, `Save(NoteSave{ID, BaseRevision, DocJSON})` |
| Versions (003) | `history.New()`, `Attach(s, st, sheets)`, `Save(SaveVersionRequest{SheetID, BaseRevision, Name, Origin})`; origin `writer` or `before_replace_all` |
| Guide (006) | `guide.New()`, `Attach(s, st)`, `Save(sheetID, StatePatch{Enabled, CurrentStep, StepStates})`, `SaveReadingList(sheetID, text)` |
| Settings | `settings.NewService(getenv)`, `Attach(s, st)`, `Update(SettingsPatch{Language, GuideIntroSeen})`; `SetDemo` does not exist yet (Phase 1) |

### Risk K3: does an open make a save? (T006)

No. Four essays opened in the built app on Xephyr `:99`, with a scratch `XDG_DATA_HOME`, one start for each essay, 12 s each:

- 001 text (made by the 004 MD importer), 002 method data (outline, `sentenceRef`, versions, target, note), 003 with a named version, 006 with the guide on.
- For each one, `revision`, `updated_at`, and the hash of `doc_json` did not change. The screenshots show each essay loaded.
- The first start filled `search_sheets` and `search_rows`. These are the derived search index of 003, not writer data. Phase 8 must leave them out of the SC-004 diff.
- The check covers an open only. It does not cover the method pane tabs, Rewrite, or Reorder.
- default (D113): the check used Python `sqlite3`, because the `sqlite3` command is not installed.

## Checkpoint Phase 0 (2026-12-27, done)

T001-T006 are done. Next: Phase 1 (T007). Only spec files changed after the `make check` of T003.

## Checkpoint Phase 1 (2026-12-27, done)

T007-T011 are done. `make check` passes. Frontend: 133 test files, 2022 tests, svelte-check 0 errors. Go: 29 packages, 274 top-level tests pass (501 with subtests), 3 skip. The Windows test binary of `internal/app` compiles. It did not run.

- default (D113): `npm run check` passed with no frontend change. `lib/api/index.ts` does not have `tourPosition`, `tourOffered`, or `tourDemo` yet. The first task that reads them must add them.
- default (D113): `SetDemo` accepts exactly the two keys `en` and `ar` in `Langs`.
- default (D113): if `HOME` is not set and `XDG_DATA_HOME` is set, the instance id has the folder suffix.

Next: Phase 2.

## Checkpoint Phase 2 part 1 (2026-12-27, done)

T012-T015 are done. `main` (ef36bdd) is merged, no conflict. `make check` passes. Frontend: 137 test files, 2043 tests, svelte-check 0 errors. Go: 29 packages ok, no Go change.

- default (D113): a `{key:<id>}` slot gives the key combination (`displayKeys`), not the command name of `labelOf`. A name from `labelOf` does not show a key, and research R17 is about key changes. Change `keySlots.ts` if the user wants the name.
- default (D113): `keySlots()` returns text parts and key parts, so that the card can show each key in the key style.
- default (D113): `TourContext` holds `lang` only. Phase 4 adds the fields that `prepare` needs.
- default (D113): if the corner of a large target covers more than half of it, the card goes to the corner of the window (FR-012).
- default (D113): `ViewSnapshot` also holds the editor selection, so that Rewrite and Reorder come back on the same sentence. It does not hold the version preview.
- `restoreSnapshot()` ends the hold itself. `stores/sheet.ts` now exports `closeSheet()` for a start with no open essay.
- For T016: import `held()` from `lib/tour/held.ts`, not from `hold.ts`. `held.ts` has no import, so it makes no cycle.
- `lib/api/index.ts` still has no `tourPosition`, `tourOffered`, or `tourDemo`. T016 must add them for its `tour.*` patch test.

Next: T016.

## Checkpoint Phase 2 part 2 (2026-12-27, done)

T016-T018 are done. `make check` passes. Frontend: 139 test files, 2083 tests, svelte-check 0 errors. Go: 29 packages ok, no Go change.

- default (D113): during the hold, a saver keeps a change and saves it when the hold ends. `flush()` does not reject for it. Only a fault can change an essay during the hold. A window close during the tour loses such a change. An essay change during the tour also loses it: `flush()` resolves (`saver.ts:98`), `show()` opens the next essay (`sheet.ts:144-149`), and `destroy()` drops the old saver (`saver.ts:210-211`). `closeSheet()` also destroys the saver.
- default (D113): the same hold rule applies to a title or target change, and to the 006 reading list saver.
- default (D113): a settings patch that is not a view patch (also `theme`) goes to Go during the hold. The view of the screen stays.
- default (D113): at exit, the tour sends a `cancel` event to each open `dialog` without `data-tour-layer`. At start no dialog was open, so the tour opened them.
- default (D113): a failed save at start stops the start. A failed `prepare` shows the step in the middle of the window.
- For Phase 3: `TourLayer` must put `data-tour-layer` on its dialog, and must open it only for `phase` `showing` and `exiting`.
- For Phase 3: call `autoStart()` after `loadSettings()`. The tour control reads `startChoice()`. The offer banner reads `shouldOffer()`.
- For Phase 3: if the opener is gone at exit, the focus goes to `[data-tour="tour-button"]`.

Next: Phase 3.

## Checkpoint Phase 3 part 1 (2026-12-27, done)

T020-T022 are done. T019 is not ticked here: a spike agent does it. `make check` passes. Frontend: 140 test files, 2096 tests, svelte-check 0 errors. Go: 29 packages ok, no Go change. `contrast.py` has no FAIL.

- default (D113): the scrim is `rgb(36 34 30 / 45%)` in light and `rgb(0 0 0 / 65%)` in dark. `--z-tour` is 20.
- default (D113): the section names on the card are the names of the spec table "Tour Steps".
- default (D113): the shortcut list names the area "App tour" and the keys "Next tour step", "Previous tour step", "Exit the tour".
- default (D113): 005 has no `--text-title-small`. The card title uses `--text-body` bold, as a dialog title does.
- default (D113): 005 has no quiet button. "Skip section", Exit, and the language toggle use the `link` variant.
- default (D113): the new token `--size-tour-card` (360px) holds the card width.
- For T023: `TourCard` gets translated `title` and `body` as props, plus `titleId`, `bodyId`, and one callback for each button. The layer picks the `missing` or variant key (data-model.md "Text keys").
- For T023: the card has no live region. Add it with the text `tour.announce`. The focus target has `data-autofocus`.
- For T023 and T025 tests: `lib/tour/reactive.svelte.ts` lets a `.test.ts` file change the props of a mounted component.
- For T024 and T025: the strings `tour.button`, `tour.resume`, `tour.startAgain`, `tour.offer`, and `tour.offer.start` exist. The close button uses `banner.dismiss`.

Next: T023 (after the T019 result).

## T019 top-layer spike (2026-12-27, done)

A spike agent ran it in WebKitGTK 4.1 (version 2.52.6, Python GObject `WebKit2` 4.1) on Xephyr `:99` with real XTest keys.

- Sequence: tour `showModal()`, app `showModal()`, tour `close()` plus `showModal()`. Tested in one task, in delayed steps, and from a `PageDown` keydown.
- The tour was on top in all three. `Escape` with `preventDefault()` sent `cancel` only to the tour, and both dialogs stayed open.
- Without `preventDefault()`, the first press closed only the tour.
- Control without the re-open: the app dialog was on top. Thus the test can tell the orders apart.
- The K1 action of plan.md is not necessary. T023 uses research R3 as written.
- The tour `close()` queues a `close` event that arrives after the re-open. T023 must not treat `close` as tour exit.
- Not checked: WebView2 (Windows build).

## Checkpoint Phase 3 part 2 (2026-12-27, done)

T019 and T023-T026 are done. Phase 3 is done. `make check` passes. Frontend: 142 test files, 2121 tests, svelte-check 0 errors. Go: 29 packages ok, no Go change. Next: Phase 4 (T027).

- K4 (top bar at 800x600, `en` and `ar`): all buttons stay in one row. Nothing wraps or hides. The block type button of the toolbar is cut to "P...".
- default (D113): no change for K4. The shortcut list button stays in the top bar.
- default (D113): the probe writes `ring=0,0,0,0` when the step has no ring.
- default (D113): the layer stops each key at its dialog, so no app handler gets a key during the tour.
- default (D113): the layer also places again when an element is added to the page, so a target that renders late gets its ring.
- default (D113): no change to the close question. During the hold, `flush()` does not reject, so the question cannot open under the tour.
- default (D113): new token `--shadow-tour-ring`, because a box shadow must be one token.
- For T029-T031: a step with no text shows its message key. `stepTextKeys()` in `steps.ts` picks `body`, `missing`, or the variant.
- For T031: `TourLayer` passes no `Capabilities` to `stepTextKeys()`. Add `pdfAvailable` from the exporter defaults.
- For T052: a window check of the real tour layer did not run. Only the gallery samples ran in a window (`en`, light).

## Demo notes (from checkpoint-demo.md, merged 2026-12-27)


## Checkpoint Phase 5 part 1 (2026-12-27, done)

T034-T037 are done. The coordinator ticks `tasks.md` at merge. `make check` passes. Frontend: 137 test files, 2043 tests, svelte-check 0 errors. Go: 281 top-level tests pass, 3 skip.

- `internal/library`: `countDoc` is now `CountDoc`.
- default (D113): the manifest has an optional essay field `foreignTerms` (`[{"text","lang"}]`). Markdown has no syntax for this mark, and the checklist needs foreign terms. Phase 6 must add it to `contracts/demo.md`.
- default (D113): the command has a flag `-content`, default `tools/demo/content`. It must run from the repository root, as `run.sh` does.
- default (D113): the manifest checks run on both languages before the command makes a folder.
- default (D113): a note on a sentence with no versions also gets a `sentenceRef` mark. Two marked sentences must not overlap.
- default (D113): the two versions of the `history` essay have the origins of the contract. The automatic version holds the added paragraph.
- The text of `foreignTerms`, `versions`, and sentence notes must occur one time in the body.

## Open for part 2

- `tools/demo/content/` does not exist yet (Phase 6). The command fails without `-content`.
- `run` returns `Result`. `Result.Sets` is ready for `settings.SetDemo` (T039). `SamplesDir` is still empty.
- T039 must write `-ui` to `ui.language`. T035-T037 only check the flag value. T039 also prints the exit line.
- A failed seed leaves `DIR/data/essayapp/`. `run.sh` removes `build/demo/` before each run.

Next: T038.

## Checkpoint Phase 5 part 2 (2026-12-27, done)

T038-T040 are done. The coordinator ticks `tasks.md` at merge. `contracts/demo.md` now has the part 1 and part 2 defaults.

- default (D113): the sample files are `sample.md`, `sample.txt`, and `sample.docx`. The names are the same in both languages.
- default (D113): the manifest must have a `sampleOnly` essay with the key `sample`.
- default (D113): the command writes the exit line to stdout. `run` takes `stdout` and `stderr`.
- `tools/demo/main_test.go` runs the test binary as the command. No Go export changed in part 2.

Open: Phase 6 must make `tools/demo/content/`. It also must add `run.sh` and `make demo`.

## Checkpoint Phase 6a English (2026-12-27, done)

T041, T042, and T044 are done. The coordinator ticks `tasks.md` at merge. `make check` passes. T043 (Arabic) is on branch `007-demo-ar`. With `8b20ff2` in a scratch clone, all `tools/demo` tests pass.

- default (D113): the banned list is now `frontend/src/lib/guide/banned.json`. The TypeScript test and the Go test read it.
- default (D113): the content test seeds each language into its own scratch library. It skips Arabic if `content/ar/` is absent.
- default (D113): the speller check runs `enchant-2`. It skips if `enchant-2` or the dictionary is absent. The English typo is "recieve".
- default (D113): the English content has a third group, "Markets", under "City essays".
- The command needs both languages. It fails on this branch until the merge of `content/ar/`.

Next: T045 and T046 (Phase 6b).

## Checkpoint Phase 4 part 1, stopped at the context ceiling (2026-12-27)

T027 and T028 are done. The `prepare` and fallback code of steps 1 to 15 is in `steps.ts`, with tests in `screens.test.ts`. Next: the texts of T029 and T030 in `en.json` and `ar.json`, then `make check`. `make check` and `npm run check` did not run. The tests of `src/lib/tour` pass.

- default (D113): each step opens both panes and sets the scope "All". A sheet list filter is cleared. The exit puts them back.
- default (D113): in the demo, a step with no essay of its own shows the `writing` essay.
- default (D113): with no essay, steps 4 to 7 and 11 to 15 mark `new-essay`. Each `missing` text must also be correct with no essay.
- default (D113): Rewrite opens only for a sentence with one `sentenceRef` id, so no ids are merged.
- default (D113): `openReorder` takes an optional level. The `appDialog` store in `stores/ui.ts` opens Settings and the shortcut list.
- For T031: the step 21 prepare must keep the 006 intro closed. `showScreen` already opens find, search, and the export dialog.

## Checkpoint Phase 4 part 1 (2026-12-27, done)

T029 and T030 are done. `npm run check` and `make check` pass. Next: T031 to T033.

- default (D113): steps 1 to 15 have `title` and `body`. Only steps with a fallback have `missing`.
- default (D113): step 1 names `PageDown`, `PageUp`, and `Escape` as plain text, because it has no key ids.
- default (D113): the repository has no prettier config. Changed files use `--single-quote --print-width 100`.
- User review: the English and Arabic texts of steps 1 to 15. Phase 7 makes the Arabic text final.

## Checkpoint Phase 4 part 2 (2026-12-27, done)

T031, T032, and T033 are done. Phase 4 is done. `npm run check` and `make check` pass. Frontend: 146 test files, 2205 tests. Go: no Go change. Next: the next open phase of tasks.md.

- default (D113): step 16 has no fallback, as in the contract. With no essay, its card shows in the middle of the window.
- default (D113): with no essay, steps 17 and 21 mark `new-essay`. Step 19 marks `sheet-list`.
- default (D113): `{folder}` in the step 20 text takes `samplesDir`. The card shows it in an LTR `bdi`.
- default (D113): `GuideTab` does not open the 006 intro during the hold. `resumeView` does not act during the hold.
- default (D113): `noWrite.test.ts` has a timeout of 60 seconds.
- User review: the English and Arabic texts of steps 16 to 22.
- For T052: no window check of steps 16 to 22 ran.

## Checkpoint Phase 7 (2026-12-27, done)

T047 to T051 are done. Phase 7 is done. `npm run check` and `make check` pass. Next: the next open phase of tasks.md.

- T051: the Arabic gallery ran on Xephyr `:99` in light and dark at 1280x800, and in light at 800x600. The buttons and the toggle mirror correctly.
- Fix: the ring shadow of `100vmax` left a corner of the frame with no dim. `--shadow-tour-ring` now uses `200vmax`, in both directions.
- default (D113): the essay check of T049 is in `screens.test.ts`, because it needs the mounted app. `tour.test.ts` checks the step and `prepare`.
- default (D113): no step body holds the search word. T048 tests it with a sample body. The folder path is in `bdi dir="ltr"`.
- default (D113): the Arabic texts name the buttons with their labels in `ar.json`. The "Method tools" section is "أدوات المنهج", as the method pane.
- User review: all Arabic `tour.*` values in `ar.json`. This replaces the Arabic review item of Phase 4 part 2.
- For T052: a window check of the real tour layer did not run. Only the gallery samples ran in a window.

## Demo notes, part 2 (from checkpoint-demo.md, T045-T046, merged 2026-12-27)


T045 and T046 are done. The coordinator ticks `tasks.md` and copies these notes at the merge.

- T045: `tools/demo/run.sh`, the `demo` target, and `build/demo/` in `.gitignore`.
- T046: quickstart "US2" steps 1 to 9 pass in `en` and in `ar`. `make check` passes.

## Quickstart "US2" results

| Step | `en` | `ar` |
|---|---|---|
| 1-3 | Pass. Tour step 1 of 22 shows. | Pass. Tour step 1 of 22 shows, right to left. |
| 4-5 | Pass. The renamed essay has its first name again. | Pass. |
| 6 | Pass. The change time of the own library did not change. | Pass. |
| 7 | Pass. Two windows run at the same time. | Pass. |
| 8 | Pass. See the note below. | Pass. See the note below. |
| 9 | Pass. No `AF_INET` or `AF_INET6` socket address. | Pass. |

- The tour title and body show message keys (`tour.step.start.welcome.title`). Phase 4 adds the text. This is not a T046 failure.
- Step 8: the window check covered the sheet list, Starred, Trash, the groups, and some essays. The `tools/demo` tests cover the full checklist.
- The open-window check works. With the demo open, `make demo` prints "Close the demo window first." and stops.
- Step 7 used a scratch `HOME` for the own app, on a private session bus. The test did not open the real library.
- Step 9 used `strace -e trace=connect,sendto` with `GOPROXY=off` and a dead proxy. This computer does not permit `unshare -rn`. The network stayed on.
- The test windows ran in Xephyr `:97` with `GTK_IM_MODULE=gtk-im-context-simple`. Without it, XTest keys did not reach the text fields.

## Defaults

- default (D113): `run.sh` finds an open demo window with `flock -n` on `library.db.lock`.
- default (D113): the build check looks at files only. A deleted source file starts no build.
- default (D113): `run.sh` sets `GOTOOLCHAIN=local`, so it also works without `make`.
- default (D113): with no argument, `run.sh` uses `system`.

## For the user review list

- Arabic `method` essay: WebKit draws the word "سجلّ" (paragraph 2) above the line of the other words. The content has the usual letters and a shadda.
- `SheetList.test.ts` "draws one page of rows" hit the 5 s timeout one time under load. It passed alone, and in the second `make check`.

## Checkpoint Phase 8a (2026-12-27, done)

T052, T053, and T054 are done. The captures pass: 176 of 176. See `walk-log.md` "Phase 8a captures". No app file changed. Next: Phase 8b (T055, T056).

- default (D113): a state also fails if the card is not inside the window, or if a step with targets has no ring.
- default (D113): the cover check counts only the part of the ring box that is in the window.
- default (D113): `capture.py` sets the theme of the demo library with SQL, because `tools/demo` has no theme flag.
- default (D113): `capture.py` reads the step list from `steps.ts`. It stops if it does not find 22 steps.
- default (D113): no change for the step 21 ring and card, because the contract check passes.
- User review: step 21. The ring also holds the editor, and at 800x600 the card covers the step button of the status bar.
- User review: step 19 at 800x600. The card covers the button "Export" of the export dialog.

## Final state (T058)

Date: 2026-12-27. All tasks T001 to T058 are done. No code changed in T058.

- `make windows`: pass. It built `build/bin/essayapp.exe`. No person ran it on Windows.
- `make check`: pass.
- Frontend: 146 test files, 2220 tests pass. svelte-check: 533 files, 0 errors, 0 warnings.
- Go (uncached run): 30 packages pass. 293 top-level tests pass (532 with subtests), 0 fail.
- Go skips: 3 (`TestRestoreCrashHelper`, `TestCrashHelper`, `TestPDF`).

| Criterion | Result | Evidence |
|---|---|---|
| SC-001 | Pass | `make demo` alone gives tour step 1 in `en` and `ar` ("Quickstart US2 results"). |
| SC-002 | Pass (computed), person check open | 736 words, about 5 minutes at 150 words per minute. Step changes took 4.2 s in total (`walk-log.md`). |
| SC-003 | Pass | 176 of 176 captures (`walk-log.md` "Phase 8a captures"). Steps 9, 10, 19, and 21 use the half-cover rule of FR-012 at 800x600. |
| SC-004 | Pass | A full tour changed 0 essays and 0 rows of writer data. Only app settings gained rows (`walk-log.md`). |
| SC-005 | Pass | The `TestContent*` tests in `tools/demo` pass for `en` and `ar`. |

The captures of SC-003 ran before the two Phase 8b fixes in `TourLayer.svelte` and `TourCard.svelte`. default (D113): no new capture run, because the fixes change focus and spoken text only.

### User review

This list replaces the other user review lists of this file and of `walk-log.md`.

Person checks:

1. Orca: take the full tour with the screen reader on. Check that it reads each step text and position (FR-011).
2. Time one full tour at your reading pace (SC-002).
3. Windows build: go to step 19. Check that the text does not name PDF (quickstart "Edge cases" step 5, FR-014, D86).

Text:

4. The English texts of steps 1 to 22.
5. All Arabic `tour.*` values in `ar.json`, and the Arabic demo text (risk K5).
6. Steps 6, 11, 12, 13, 15, and 17 can show the "missing" text while an essay is open. The text then says "With no essay, ...". Decide if this wording is good.
7. The Arabic shortcut list uses both "اللوح" and "اللوحة" for "pane".

Appearance:

8. FR-012 change (default 24): a card can cover at most half of a very large target. At 800x600, check steps 9, 10, 19, and 21. At step 19, the card covers the button "Export". At step 21, it covers most of the status bar step line.
9. Step 21: the ring also holds the editor, so the editor has no dim.
10. The shape of the `tour` icon.
11. The 176 tour captures (SC-003). If the images are gone, run `tools/audit/capture.py` again (quickstart "Window checks").
12. Arabic `method` essay: WebKit draws the word "سجلّ" (paragraph 2) above the line of the other words.

Behavior and tests:

13. Default 8: old libraries see the offer banner one time after the update.
14. `SheetList.test.ts` "draws one page of rows" hit the 5 s timeout one time under load. It passed alone and in the next `make check`.
