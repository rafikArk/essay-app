# Tasks: essayApp Find, History, and Search (003)

**START CONDITION: 003 starts only after 005 (`005-design-ux`) and 002 (`002-method-tools`) merge into `main`. Do not start any task before that.** 003 does not need 006.

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required. The constitution (IV) needs tests first for logic. Write each test, see it fail, then write the code.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: the task can run in parallel. It uses other files and needs no open task of its phase.
- **[US1]**, **[US2]**, **[US3]**: the user story of the spec.
- **(changes 00N)**: the task changes code or a contract of feature 00N.
- Paths of 002 code come from the 002 plan. If the merged path differs, use the merged path.

## Rules for every phase

- One agent does one phase. A phase has at most 8 tasks.
- New screens use only the 005 tokens, components, and patterns (FR-035).
- Each phase ends with `go test ./...`, `cd frontend && npm run test`, `npm run check`, and `wails build -tags webkit2_41`. Then commit and add one row to [coordination.md](coordination.md).
- A window check covers both essay languages (`en`, `ar`), both interface languages, and both themes, at 1100x720 and 800x600. Run `tools/audit/capture.py` in the background with a log file. Look at each image.

---

## Phase 1: Setup

**Purpose**: Check the start condition. Add the shared names, keys, tokens, and icons.

- [x] T001 Rebase `003-history-search` on `main`. Make sure that `frontend/src/lib/shortcuts.ts`, `frontend/src/lib/method/`, `frontend/src/lib/components/method/`, `internal/notes/`, and `tools/audit/capture.py` exist. If 002 or 005 contracts changed, update `specs/003-history-search/contracts/find-api.md` and `contracts/screens.md` first. Set migration number N in `specs/003-history-search/coordination.md`.
- [x] T002 [P] (changes 001) Add the `find.*`, `history.*`, `search.*`, `empty.history`, `empty.search`, and `empty.searchNone` keys of `contracts/screens.md` to `frontend/src/lib/i18n/en.json` and `ar.json`. The parity test must pass.
- [x] T003 [P] (changes 005) Add `--color-find-match` and `--color-find-current`, light and dark, to `frontend/src/lib/styles/tokens.css` and `themes.css`. Add the 4.5:1 and 3:1 cases to `contrast.test.ts` first.
- [x] T004 [P] (changes 005) Add the icons `history`, `match-case`, `ignore-diacritics`, `chevron-up`, and `replace` (mirrored) to `frontend/src/lib/components/icons/UiIcon.svelte`. Extend `icons.test.ts` first.
- [x] T005 (changes 005) Change the registry test in `frontend/src/lib/shortcuts.test.ts`: one key can be in two areas that never have the focus at the same time (`Mod-F` in `library`, `Ctrl+F` in `find`). Any other duplicate still fails.
- [x] T006 (changes 005) Add the areas `find` and `history`, and all entries of `contracts/ui-shortcuts.md`, to `frontend/src/lib/shortcuts.ts`. Show the two areas after the 002 and 006 areas in the shortcut list. Handlers come in later phases.

**Checkpoint**: The build passes. No behavior changes.

---

## Phase 2: Foundation (tests first)

**Purpose**: Fold rule, migration, and settings. All stories need them.

- [x] T007 Write `testdata/text/fold-search.json`: at least 30 vectors for `en` and 30 for `ar`, with diacritics, tatweel, the 8 composition pairs, both digit sets, and mixed scripts.
- [x] T008 [P] (changes 001) Write `internal/textfold/search_test.go`, then add `FoldSearch` and `FoldMap` in the new file `internal/textfold/search.go`. `FoldMap` must give the start and the end of each source cluster, so trailing diacritics stay inside a match. The 001 `Fold` in `fold.go` stays unchanged.
- [x] T009 [P] (changes 001) Write `frontend/src/lib/text/fold.test.ts` with the same vectors, then add `foldSearch` and `foldMap` to `frontend/src/lib/text/fold.ts` (`contracts/find-api.md`). The 001 `fold` stays unchanged.
- [x] T010 (changes 001) Write the migration test in `internal/store/store_test.go`: upgrade from the last version, and `DeleteForever` removes versions, search rows, and FTS rows through the cascade. It must fail.
- [x] T011 (changes 001) Add `internal/store/migrations/000N_history_search.sql` with `essay_versions`, `search_rows`, `search_fts`, its three triggers, and `search_sheets` (`data-model.md`). T010 must pass. If the cascade does not fire the delete trigger, record the plan fallback in `coordination.md`.
- [x] T012 [P] (changes 001) Write the test in `internal/settings/settings_test.go`, then add `FindOptions` to `internal/settings/types.go` and `service.go`: keys `find.matchCase` (default `false`) and `find.ignoreDiacritics` (default `true`).

**Checkpoint**: Foundation is ready. Phases 3 and 5 can run in parallel.

---

## Phase 3: US1a Find logic (tests first) (Priority: P1)

**Goal**: Matches, replace, and the plugin work with no screen.

**Independent test**: Vitest passes for both scripts, with and without diacritics.

- [x] T013 [US1] Write `frontend/src/lib/find/matches.test.ts`: all block types of FR-002, footnotes, footnote atoms inside a match, hard breaks, two blocks, trailing diacritics, no overlap, empty query, diacritics-only query, match case.
- [x] T014 [US1] Write `findMatches` with the per-node `WeakMap` cache in `frontend/src/lib/find/matches.ts` (research R3 to R5).
- [x] T015 [US1] Write `frontend/src/lib/find/commands.test.ts`: marks of the first character, links and foreign terms (partial too), sentence versions unchanged, footnote atoms to the end, footnote text, empty replacement, replacement that contains the query, one undo, `null` when not editable, exact typed text.
- [x] T016 [US1] Write `replaceOne` and `replaceAll` in `frontend/src/lib/find/commands.ts` (research R6).
- [x] T017 [US1] Write `frontend/src/lib/find/plugin.test.ts`: open, close, current match, wrap in both directions, update within 100 ms after an edit, current match stays at or after its old place.
- [x] T018 [US1] Write `findKey`, `findPlugin`, `setFind`, `nextMatch`, and the decorations `find-match` and `find-match-current` in `frontend/src/lib/find/plugin.ts`. Add their styles with the two tokens to `frontend/src/lib/find/find.css`.
- [x] T019 [US1] Add the SC-001 speed test to `frontend/src/lib/find/speed.test.ts`: 20,000 words, matches under 0.5 s, under 100 ms after a one-block edit, replace all under 2 s.

**Checkpoint**: Find logic is complete. The story window check is in Phase 4.

---

## Phase 4: US1b Find screen (Priority: P1) (MVP)

**Goal**: The writer finds and replaces text in the window.

**Independent test**: Quickstart US1, steps 1 to 3 and 5 to 8. Step 4 needs Phase 6b for the automatic version.

- [x] T020 [US1] Build `frontend/src/lib/find/FindBar.svelte` (`contracts/screens.md`): two rows, "n of m", "No results", toggles, disabled states, `Enter`, `Shift+Enter`, `Enter` and `Ctrl+Enter` in the replace field, `Alt+C`, `Alt+D`, `Escape`, accessible names, `BidiText` direction, toast "Replaced n matches." with "Undo". "Replace all (n)" shows the count.
- [x] T021 [P] [US1] (changes 005) Add a find bar section with all its states to `frontend/src/gallery/Gallery.svelte`.
- [x] T022 [US1] (changes 001) Add `findPlugin` and `find.css` to `frontend/src/lib/editor/createEditor.ts`. Mount `FindBar` in `frontend/src/lib/editor/Editor.svelte`. Read and save the options through the settings store in `frontend/src/lib/stores/settings.ts`. Disable replace in the trash with the tooltip "This essay is view-only".
- [x] T023 [US1] (changes 001) Open the footnote popover with the match marked when a footnote match is current, in `frontend/src/lib/editor/extensions/footnote.ts`. Test first in `footnote.test.ts`.
- [x] T024 [US1] (changes 002) `Ctrl+F` and `Ctrl+H` close Rewrite or Reorder first, then open the bar (research R9), in `frontend/src/lib/stores/ui.ts`. Test first.
- [x] T025 [US1] (changes 005) Handle `Ctrl+F`, `Ctrl+H`, `F3`, and `Shift+F3` in `frontend/src/App.svelte`. `Ctrl+F` acts only with the focus in the editor pane or the method pane. A one-line selection becomes the query.
- [x] T026 [US1] (changes 005) Add a find button on the editor top bar, with the `search` icon (FR-001). No editor menu entry (D112, D113).
- [x] T027 [US1] (changes 005) Add the states `70-find-open`, `71-find-replace`, and `72-find-footnote` to `tools/audit/capture.py`. The seed needs no new text. Then do the window check of the states.

**Checkpoint**: US1 works, without the automatic version before replace all.

---

## Phase 5: US2a History service (tests first) (Priority: P2)

**Goal**: Go saves, lists, renames, deletes, and restores versions.

**Independent test**: `go test ./internal/history` passes for `en` and `ar` essays.

- [x] T028 [US2] Write `internal/history/service_test.go`: Save (name cleaning, bidi controls removed, 200-character limit, origins, `conflict`, `storage_full`), List (newest first, no `doc_json`), Get, Rename, Delete, trash rules, duplicate has no history, a version never changes except its name.
- [x] T029 [US2] Add the types of `contracts/go-bindings.md` in `internal/history/types.go`. Write `Save`, `List`, `Get`, `Rename`, and `Delete` in `internal/history/service.go`.
- [x] T030 [US2] Write `internal/history/restore_test.go`: all FR-013 and FR-014 data equal after many changes, in both languages (SC-004), `before_restore` version, unchanged columns of FR-021, `guides` and `rebuilds` unchanged when 006 is merged, language change, a lower `format` restores empty data, `conflict`, `read_only`.
- [x] T031 [US2] Write `Restore` in `internal/history/restore.go`: one transaction (research R12), `doc.Sanitize`, then the `OnSave` listeners and `library:changed`. A failed version save restores nothing.
- [x] T032 [P] [US2] Write `TestRestoreCrash` in `internal/history/crash_test.go`: 50 forced stops during save, restore, and replace all. No lost version and no half-changed essay (SC-007).
- [x] T033 [P] [US2] Write the speed test in `internal/history/bench_test.go`: list, get, and restore under 2 s with 100 versions of 20,000 words (SC-005).
- [x] T034 [US2] (changes 001) Bind `history.Service` in `main.go` and attach the store. Build the Wails bindings.

**Checkpoint**: The history service is complete. The story window check is in Phases 6a and 6b.

---

## Phase 6a: US2b History tab (Priority: P2)

**Goal**: The writer saves, lists, renames, and deletes versions.

**Independent test**: Quickstart US2, steps 1, 2, and 7.

- [x] T035 [US2] Test first, then write `frontend/src/lib/api/history.ts` and `frontend/src/lib/stores/history.ts`: list, save, rename, delete, reload, `conflict` flush and one retry.
- [x] T036 [US2] (changes 001) Add `flushAll()` to `frontend/src/lib/stores/saver.ts`: the sheet saver and each 002 note saver. Test first in `saver.test.ts`. The history store calls it before save.
- [x] T037 [P] [US2] Build `frontend/src/lib/history/HistoryTab.svelte` and `VersionRow.svelte`: list, date and time by `Intl.DateTimeFormat`, origin labels, `empty.history`, busy state, save-failed banner, trash rules, `more` menu, arrows, `Enter`, `F2`, `Delete`, rename and delete dialogs. Version names and dates are in `BidiText` isolates (FR-033).
- [x] T038 [P] [US2] Build `frontend/src/lib/history/SaveVersionPopover.svelte`: optional name, `Enter`, `Escape`, toast "Version saved."
- [x] T039 [US2] (changes 002) Add the `history` tab, last in the list, to `frontend/src/lib/components/method/MethodPane.svelte` and the tab value in `frontend/src/lib/stores/ui.ts`.
- [x] T040 [US2] (changes 002) Show the method pane tabs as icon only, with tooltip and `aria-label`, when the names do not fit, in `frontend/src/lib/components/method/TabList.svelte` (plan D3). Test first.
- [x] T041 [US2] (changes 005) Handle `Ctrl+S` and `Mod-5` in `frontend/src/App.svelte`. Add the menu command "Save version" to the editor `more` menu in `frontend/src/lib/components/Toolbar.svelte` (FR-012). Add its keys to `en.json` and `ar.json`. Done: keys only, no menu entry (D112, D113). No new i18n key.
- [x] T042 [US2] (changes 005) Add the state `history-list` to `tools/audit/capture.py` and versions of all three origins to `tools/audit/seed/main.go`. Then do the window check. At 800x600 in Arabic, all five tabs must fit. Done: states 73-75; four tabs fit (the fifth, Guide, comes with 006).

**Checkpoint**: Versions save and list. The writer cannot preview them yet.

---

## Phase 6b: US2b Preview and restore (Priority: P2)

**Goal**: The writer previews and restores a version. Replace all saves a version first.

**Independent test**: Quickstart US2, steps 3 to 6 and 8, and US1 step 4.

- [x] T043 [US2] (changes 001) Let `frontend/src/lib/editor/Editor.svelte` and `frontend/src/lib/components/EssayHeader.svelte` read a view-only version source from the history store, in the version direction and fonts. The open essay does not change. Test first in `history.test.ts`.
- [x] T044 [US2] (changes 002) Add a source parameter to the view-only method tools in `frontend/src/lib/components/method/`: outline, sentence versions, notes, and set-aside material of the version, with copy. Test first. Plan fallback: read-only lists in the History tab.
- [x] T045 [US2] Build `frontend/src/lib/history/PreviewBanner.svelte`: name and date, "Restore this version", "Close preview", `Escape`. `Ctrl+F` finds in the preview with replace disabled.
- [x] T046 [US2] Build the restore dialog and flow in `frontend/src/lib/stores/history.ts` and `HistoryTab.svelte`: focus on Cancel, close Rewrite or Reorder, `flushAll`, restore, reopen the sheet with an empty undo history, reload notes, toast. Test first.
- [x] T047 [US2] "Replace all" calls `flushAll` and `History.Save(before_replace_all)` before it replaces, in `frontend/src/lib/find/FindBar.svelte`. A failed save replaces nothing and shows the danger banner (FR-020). Test first.
- [x] T048 [US2] (changes 005) Add the states `history-preview` (an `ar` version in an `en` interface and the reverse) and `history-restore-dialog` to `tools/audit/capture.py`. Done: states 76-78.
- [x] T049 [US2] Do the window check of `history-preview`, `history-restore-dialog`, `history-list`, and `find-replace`. Done: 800x600, en and ar, light and dark.

**Checkpoint**: US1 and US2 are complete.

---

## Phase 7: US3a Search service (tests first) (Priority: P3)

**Goal**: Go indexes and searches the library. This phase can run in parallel with Phases 6a and 6b.

**Independent test**: `go test ./internal/search` passes.

- [x] T050 [US3] Write `internal/search/extract_test.go`, then `Extract` and the row types in `internal/search/extract.go` and `types.go`: all kinds of `data-model.md`, and no unchosen sentence versions, essay versions, or 006 data.
- [x] T051 [US3] Write `internal/search/index_test.go`, then `Reindex` and the five stale rules in `internal/search/index.go`. Include edits by `SaveContent`, `UpdateMeta`, restore, duplicate, and note add, edit, and delete.
- [x] T052 [P] [US3] Write `internal/search/query_test.go` cases for `ParseQuery` and `Snippet`, then `internal/search/parse.go` and `snippet.go`: quotes, empty terms, original diacritics in the match, about 40 characters, cut at a space.
- [x] T053 [US3] Write `Query` tests in `query_test.go`, then `internal/search/service.go`: `MATCH` and the short-term `instr` path, all terms, no trash, title matches first, 3 places, `morePlaces`, 200 limit, `total`, safe quoting of FTS characters.
- [x] T054 [US3] Write `Attach` in `internal/search/service.go`: start-up job, `OnSave` reindex after 1 s with no save, and `Query` waits for the job. Test first, with `go test -race`.
- [x] T055 [P] [US3] Write the speed test in `internal/search/bench_test.go`: 1,000 essays, under 1 s, with one query of short terms only (SC-006). If it fails, record the plan fallback in `coordination.md`.
- [x] T056 [US3] (changes 001) Bind `search.Service` in `main.go` and call `search.Attach` before the app starts. Build the Wails bindings.

**Checkpoint**: The search service is complete. The story window check is in Phase 8.

---

## Phase 8: US3b Search screens (Priority: P3)

**Goal**: The writer searches all essays and opens the right place.

**Independent test**: Quickstart US3.

- [x] T057 [US3] Test first, then write `frontend/src/lib/api/search.ts` and `frontend/src/lib/stores/search.ts`: query, ignore old responses, keep results while essays open (FR-030). Flush with `flushAll` before a query (FR-031).
- [x] T058 [P] [US3] Build `frontend/src/lib/search/LibrarySearch.svelte` and `ResultRow.svelte`: status lines, both empty states, place rows, match fill, `BidiText` isolates, ellipsis, arrows, `Enter`, both `Escape` steps.
- [x] T059 [US3] (changes 001) Add the `search` button to the sheet list pane header in `frontend/src/lib/components/SheetList.svelte`, and show `LibrarySearch` in place of the filter and list.
- [x] T060 [US3] (changes 005) Handle `Ctrl+Shift+F` in `frontend/src/App.svelte`: show the sheet list pane, and close the method pane cover first in a narrow window.
- [x] T061 [US3] (changes 001) Open a title or topic result: open the essay, focus the field in `frontend/src/lib/components/EssayHeader.svelte`, and select the match. Test first.
- [x] T062 [US3] Open a text result with the find bar (ignore diacritics on, match case off) and a footnote result with its popover, in `frontend/src/lib/stores/search.ts`. Do not change the saved find options. Test first.
- [x] T063 [US3] (changes 002) Open an outline, note, or set-aside result: open the method pane tab, select the item, and scroll to it, in `frontend/src/lib/stores/ui.ts` and `frontend/src/lib/components/method/`. Test first.
- [x] T064 [US3] (changes 005) Add the states `search-results` and `search-empty` to `tools/audit/capture.py` and the seed text to `tools/audit/seed/content.go`. Then do the window check. Done: states `79-search-start` to `87-search-open-set-aside`, 800x600, en and ar, light and dark.

**Checkpoint**: All three stories work.

---

## Phase 9a: Polish, test sets and contracts

- [x] T065 [P] Write the SC-002 set for find in `frontend/src/lib/find/sc002.test.ts`: at least 30 searches per language with diacritics and mixed scripts, exact expected matches.
- [x] T066 [P] Write the SC-002 set for library search in `internal/search/sc002_test.go`: at least 30 searches per language, exact expected essays.
- [ ] T067 [P] (changes 005) Add the new tokens, icons, and keys to `specs/005-design-ux/contracts/tokens.md`, `icons.md`, and the 005 shortcut contract.
- [ ] T068 [P] (changes 002) Add the History tab and the icon-only tab rule to `specs/002-method-tools/contracts/screens.md`.
- [ ] T069 Run all tests, `TestRestoreCrash`, both speed tests, and the full window check with `nmcli networking off`, only with the user's approval for that command (SC-008). Without approval, search the new code for network calls and record the manual check as open in `coordination.md`.

---

## Phase 9b: Polish, manual walk

- [ ] T070 Do `quickstart.md` section 3 in `en` and `ar` essays, in both interface languages and both themes. Use keyboard only for one full pass (FR-034).
- [ ] T071 With 100 versions of a 20,000-word essay, measure in the window: list and preview under 2 s, typing under 100 ms (SC-005). Save a named version in under 10 s (SC-003).
- [ ] T072 Record the results and the open defaults D1 to D13 in `specs/003-history-search/coordination.md`. Fix each defect or add a task for it.

---

## Dependencies and order

```text
005 and 002 in main -> 1 -> 2
2 -> 3 -> 4
2 -> 5
4 + 5 -> 6a -> 6b
2 -> 7
4 + 6b + 7 -> 8 -> 9a -> 9b
```

- Phase 6a needs Phases 4 and 5, because 4 and 6a edit `App.svelte` and `Toolbar.svelte`. Phase 6b needs Phase 6a.
- Phase 7 needs Phase 2. It can run in parallel with Phases 3 to 6b. The restore case of T051 needs Phase 5.
- Phase 8 needs Phases 4, 6b, and 7. T063 and Phases 6a and 6b edit `ui.ts` and `method/`.
- Phases 3 and 5 can run in parallel. Merge `en.json` and `ar.json` by hand.
- Parallel agents need one worktree each. `main.go` changes in T034 and T056: merge the two by hand.

## Parallel examples

- Phase 1: T002, T003, T004.
- Phase 2: T008, T009, T012 after T007.
- Phase 5: T032, T033 after T031.
- Phase 6a: T037, T038 after T035.
- Phase 9a: T065 to T068.

## Implementation strategy

MVP is Phases 1 to 4 (US1). Then US2 (Phases 5 to 6b). Then US3 (Phases 7 and 8). Each story can merge alone, but US1 replace all has no automatic version until T047.
