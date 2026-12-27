# Coordination: 003 find, history, and search

**Start condition**: 005 and 002 are merged into `main`. 003 does not start before that.

**Tasks**: [tasks.md](tasks.md). One agent does one phase.

**Migration number N**: `0004` (`0004_history_search.sql`). 006 has `0003_guide.sql` and merges first. If 003 merges first, rename it to `0003`, and 006 takes `0004`.

## Phase log

| Phase | Tasks | Content | Status | Commit | Notes |
|---|---|---|---|---|---|
| 1 | T001-T006 | Setup | done | 5e43972 | `make check` passes, 1358 frontend tests |
| 2 | T007-T012 | Foundation | done | 904076e | `make check` passes, 1441 frontend tests |
| 3 | T013-T019 | US1a find logic | not started | | |
| 4 | T020-T027 | US1b find screen | done | 6c7c706 and later | 1508 frontend tests, `make check` passes |
| 5 | T028-T034 | US2a history service | done | 6631068 and later | `make check` passes, 1508 frontend tests |
| 6a | T035-T042 | US2b History tab | not started | | |
| 6b | T043-T049 | US2b preview and restore | not started | | |
| 7 | T050-T056 | US3a search service | in progress | e9cd935 and later | Part 1 (T050-T053) done, `make check` passes |
| 8 | T057-T064 | US3b search screens | not started | | |
| 9a | T065-T069 | Polish: test sets, contracts | not started | | |
| 9b | T070-T072 | Polish: manual walk | not started | | |

## Notes for later phases

### Defaults for the user to check (plan D1 to D13)

| # | Decision | Default now |
|---|---|---|
| D1 | Spec open questions 1 to 5 | No timer versions, no letter-form folding, no trash in search, no history copy on duplicate, no version limit. |
| D2 | Keys | `Ctrl+F`, `Ctrl+H`, `Ctrl+Shift+F`, `Ctrl+S`, `Mod-5`, `F3`. |
| D3 | Place of the history | Fifth tab of the method pane. Icon-only tabs when five do not fit. |
| D4 | Confirmation before replace all | None. The button label shows the count. |
| D5 | `Ctrl+S` | Opens the save version popover. |
| D6 | Search result shape | One row per essay, up to 3 places, at most 200 essays. |
| D7 | Snapshot storage | Plain text, no compression. |
| D8 | Find options scope | App-wide. |
| D9 | Library search place | The sheet list pane. |
| D10 | Version rename and delete in the trash | Not allowed. |
| D11 | 006 trial after a restore | The restore does not write `guides`. |
| D12 | Fold rule | New `FoldSearch`. The 001 `Fold` stays. |
| D13 | Version name length | 1 to 200 characters. |

### Analyze notes

- The plan splits into 11 work units: phases 6 and 9 each have an a and a b part, to keep at most 8 tasks.
- FR-001 and FR-012 need a menu command. D112 forbids an editor menu (D113). Do not add the editor `more` menu entries of T026 and T041.
  - History: the "Save version" button of the History tab is the pointer path.
  - Find: phase 4 (T026) adds a find button on the editor top bar, with the `search` icon. User review.
- `Snippet` needs cluster ends. `contracts/go-bindings.md` gives `FoldMap` only the starts. T008 adds the ends.

### Open decisions D27-D41 (decision log)

The user is away (D113). Each open item takes the default of its source.

| D | Item | Answer: default (D113) |
|---|---|---|
| D27 | Arabic letter forms in search | Not equal. No letter-form folding. |
| D28 | Snapshot storage | Plain text, no compression. |
| D29 | Find options scope | App-wide, two settings keys. |
| D30 | Timer versions | None. |
| D31 | Search and trash | Search skips the trash. |
| D32 | Duplicate essay | No history copy. |
| D33 | Version limit | None. |
| D34 | Keys and `Ctrl+S` | Plan D2. `Ctrl+S` opens the save version popover. |
| D35 | Confirm replace all | None. The button shows the count. |
| D36 | Search result shape | One row per essay, up to 3 places, at most 200 essays. |
| D37 | Library search place | The sheet list pane. |
| D38 | History of a trashed essay | View-only. No rename, no delete. |
| D39 | Restore and 006 guide | The restore does not write `guides`. |
| D40 | Version name length | 1 to 200 characters. |
| D41 | Menu commands | D112 applies: no editor menu. See the analyze notes. |

### Phase 1 rebase (T001)

- Rebase on `main` 4020b6d: no conflicts. `make check`: 1320 frontend tests and all Go packages pass.
- 006 is not in this branch. The method pane has three tabs, so History is the fourth tab.
- 002 change for T036 and later: use `flush()` of `lib/stores/sheet.ts`, not a new `saver.flushAll`.

### Checkpoints

### Checkpoint phase 1 (2026-12-26)

Result: T001-T006 are done. `make check` passes: 1358 frontend tests, all Go packages, `wails build`. No window check: phase 1 has no capture state.

Notes for phase 2:

- Migration file: `0004_history_search.sql`. This branch has `0001` and `0002` only. `migrate.go` accepts the gap.
- A library that 003 opened at version 4 skips `0003_guide.sql`. Merge 006 first, and use a scratch library for tests by hand.
- `node_modules` is installed in this worktree.

Notes for later phases:

- Message keys: `find.*`, `history.*`, `search.*`, and `empty.*` exist in `en.json` and `ar.json` (T002, T006). Counts use the six plural suffixes. Unnamed versions have their own preview, restore, and delete texts.
- Shortcut ids: `find.*`, `history.*`, `search.*`, and `app.search`. The search keys are in the `library` area.
- The registry test allows two fields of one area to share a key only through its `apart` list.
- The current find match takes `--color-surface-page` as its text color.
- The Arabic strings have no native reader check (user review).

### Checkpoint phase 2 (2026-12-26)

Result: T007-T012 are done. `make check` passes: 1441 frontend tests, all Go packages, `wails build`. No window check: phase 2 has no capture state.

Default (D113):

- Tatweel does not stop the composition of a base letter and a hamza or madda. So `FoldSearch` gives the same result when it runs two times.

Notes for phase 3 and later:

- `foldMap(text, options)` in `lib/text/fold.ts` gives `folded`, `start`, and `end`. The end of a cluster also covers the removed text after it.
- Go: `textfold.FoldMap(s, textfold.Options{...})` returns `folded, start, end`. The offsets are bytes. The zero `Options` ignores case and keeps diacritics.
- The TypeScript `Settings` has `find: FoldOptions` (keys `find.matchCase` and `find.ignoreDiacritics`). Phase 4 reads and saves it.
- The cascade from `sheets` fires the FTS delete trigger. The plan fallback is not necessary.
- Run npm commands after `nvm use 22`, or use `make`. The default Node 16 fails.


### Checkpoint phase 3 (2026-12-26)

Result: T013-T019 are done. `make check` passes: 1476 frontend tests, all Go packages, `wails build`. No window check: phase 3 has no screen.

Defaults:

- default (D113): `replaceOne` and `replaceAll` take a fourth argument, `editable`. An `EditorState` does not know if the editor is editable.
- default (D113): A replacement loses line ends and hidden direction controls, as footnote text does.
- default (D113): A replace that makes a footnote longer than 2,000 characters skips that footnote.
- default (D113): A query of diacritics only matches nothing, also when "ignore diacritics" is off.
- default (D113): For a new query, the current match is the first one at or after the current match, or after the cursor when find opens.

Notes for phase 4:

- No code registers `findPlugin()` yet. Register it with `editor.registerPlugin`, or add it in `createEditor`.
- Open, close, query, and options go through `setFind`. Read the state with `findKey.getState`.
- After an edit, the list can be up to 100 ms old. It drops changed matches, but it does not hold new ones. Before "replace all" shows its number, call `setFind(tr, { matches: [] })` to update the list.
- A current footnote match only marks its marker. The popover is T023.
- `find.css` holds `scroll-margin-block` for the current match. The window check must show that the bars do not cover it.

### Checkpoint phase 4, part 1 (2026-12-26)

Result: T020-T025 are done. `make check` passes: 1506 frontend tests, all Go packages, `wails build`. Next: T026 (top bar find button), then T027 (window check, own agent).

Defaults:

- default (D113): `FindBar` mounts in `App.svelte`, not in `Editor.svelte`, so it lies over the essay scroll area. The text gets a top padding while the bar shows.
- default (D113): Find fields use the essay direction. `Escape` and `close` keep the cursor and focus the essay text.
- default (D113): `F3` with the bar closed opens it. `Ctrl+F` keeps an open replace row.
- default (D113): A current footnote match opens its popover without the focus. A press in the essay closes it.

Notes for T026 and T027:

- T026: call `openFind(false)` from `lib/stores/ui.ts`. No menu entry (D112).
- T027: check that the find bar and the footnote popover do not cover the current match, at 800x600 with the replace row. jsdom has no layout.

### Checkpoint phase 4, part 2 (2026-12-26)

Result: T026 and T027 are done. Phase 4 is complete. `make check` passes: 1508 frontend tests, all Go packages, `wails build`. Next: phase 5 (T028).

Capture states used: `70-find-open`, `71-find-replace`, `72-find-footnote`. The next free number is 73.

Window check (Xephyr :99, en and ar, light and dark at 800x600, light at 1280x800): the find bar and the footnote popover do not cover the current match.

Defects fixed:

- The view did not scroll to the current match in WebKit. ProseMirror puts the old scroll place back after the plugin views run. The scroll now runs in a microtask.
- The find button pushed the toolbar "More" button under it at 800x600. The block type button now gets short there.

Defaults:

- default (D113): The find button is first in the end group of the top bar. It shows with each open essay, also in Rewrite, Reorder, and the trash.

User review:

- At 800x600 with all panes, the block type button shows "Para…".
- The check did not cover a long footnote. Its popover can lie over the find bar, or can hide a match inside the popover.

### Checkpoint phase 5, part 1 (2026-12-26)

Result: T028-T033 are done. `make check` passes: 1508 frontend tests, all Go packages, `wails build`. No window check: phase 5 has no screen. Next: T034 (bind `history.Service` in `main.go`).

Defaults:

- default (D113): A line break in a version name becomes a space.
- default (D113): Restored notes get ids above the highest note id, so a late save of an old note finds nothing.
- default (D113): 006 is not in this branch. The restore test dumps each other table, so it covers `guides` and `rebuilds` after the merge.

Notes for T034 and later:

- T034: call `history.Attach(hist, lib.Store, sheets)` in `OnStartup`, and add `hist` to `Bind`.
- `library` has three new functions for the restore: `ReadSheet`, `Derived`, and `Restored`.
- `Restore` calls the `OnSave` listeners and sends `library:changed`. The frontend must reopen the sheet and drop its note savers.
- `TestRestoreCrash` adds about 30 s to `go test`.
- `doc.Sanitize` is not always stable: the cut of an outline item at 1,000 characters can leave a space. A second call removes it. This is old 002 behavior.

### Checkpoint phase 5, part 2 (2026-12-26)

Result: T034 is done. Phase 5 is complete. `main.go` binds `history.Service`. `make check` passes: 1508 frontend tests, all Go packages, `wails build`. Next: phase 6a (T035).

Notes for phase 6a:

- The bindings are in `frontend/wailsjs/go/history/Service`. Git ignores them, so `wails build` must run first.
- T036 before T035 is easier, because the history store calls `flushAll()`.
- `flush()` in `stores/sheet.ts` already saves the sheet saver and the note savers (`addFlusher`). Check it before you write `flushAll()` in `saver.ts`.

### Checkpoint phase 6a, part 1 (2026-12-26)

Result: T035-T040 are done. `make check` passes: 1546 frontend tests, all Go packages, `wails build`. Next: T041 (`Ctrl+S`, `Mod-5`), then T042 (window check, own agent).

Defaults:

- default (D113): `flushAll()` saves each saver that has changes. A saver joins the list on a change and leaves it on a full save or on `destroy`.
- default (D113): A conflict on a version save reads the revision from `getSheet`, then tries one more time.
- default (D113): If a save from the popover fails, the popover closes and the History tab opens with the banner.
- default (D113): The busy state of "Save version" is `aria-busy` and `aria-disabled`. 005 defines no busy look.
- default (D113): The rename dialog uses the `history.rename` button label. An empty name removes the name.
- default (D113): New key `history.more` ("Version actions") names the row menu.

Notes for T041 and later:

- T041: D112 and D113 forbid the editor menu entry. Do `Ctrl+S` and `Mod-5` only. Mount `history/SaveVersionPopover.svelte` with an `opener` under the top bar. `Mod-5` uses `openMethodPane('history')` or `closeMethodPane`.
- T041: do not open the popover in a trashed essay or with no essay.
- T043: give `onpreview` to `HistoryTab` in `MethodPane.svelte`. With no `onpreview`, a row has no "Preview" item, and `Enter` does nothing.
- T046: `stores/sheet.ts` has `openRevision()`. The restore toast can use `Toast` with `onundo={null}`.
- T040: `TabList` already had the icon-only mode from 002. T040 added its tests only.
- T042: check five tabs at 800x600 in Arabic, and the version row menu and the popover.

### Checkpoint phase 6a, part 2 (2026-12-26)

Result: T041 and T042 are done. Phase 6a is complete. `make check` passes: 1547 frontend tests, all Go packages, `wails build`. Next: phase 6b (T043).

Window check: 800x600, Arabic, light. The tabs, the version row menu, and the save version popover are correct. No defect. This branch has four tabs. The fifth (Guide) comes with 006, so check the fit again after that merge.

Defaults:

- default (D113): A second `Ctrl+S` keeps the one popover. `Ctrl+S` in another popover does nothing.
- default (D113): When the popover closes, the focus goes back to the place it came from.
- default (D113): The capture states are `73-history-list`, `74-history-row-menu`, and `75-save-version-popover`. Next free: 76.

User review list:

- A version with no name shows its date and time on line 1 and again on line 2. `contracts/screens.md` "Version row" asks for this.

Notes:

- The row menu has no "Preview" item until T043.
- `tools/audit/capture.py` reads `ESSAY_AUDIT_DISPLAY`. The default stays `:99`. Use `:97` for 003.
- The seeder flag `-history` gives the long essays four versions plus one "Before restore" version.

### Checkpoint phase 6b, part 1a (2026-12-26)

Result: T043-T045 are done. `make check` passes: 1557 frontend tests, all Go packages, `wails build`. Left: T046 and T047, then T048 and T049.

Defaults:

- default (D113): In a preview, the status bar, the text toolbar, and Reorder do not show. `Mod-Alt-N` and `Mod-Alt-S` do nothing.
- default (D113): The focus goes to "Close preview" when a preview opens. After the close, it goes back to the version row.
- default (D113): In a preview, the Set aside tab shows each whole text as selectable text, with no buttons.

Notes for T046 and T047:

- `stores/history.ts` has `preview`, `openPreview`, and `closePreview`. `notesReadOnly` is true during a preview.
- T046: `history/PreviewBanner.svelte` takes `onrestore`. `App.svelte` does not give it yet, so the button is disabled. Put the dialog there, with a "primary" confirm button.
- T046: `App.svelte` keys the essay column on `$current.id`. A restore needs a second key, so the editor starts again with an empty undo history.
- T046: the i18n keys of `history.restore.*` and `history.restored` are there in `en` and `ar`.
- T047: `saveVersion('', 'before_replace_all')` calls `flushAll` and returns null on a failure.

### Checkpoint phase 6b, part 1b (2026-12-26)

Result: T046 and T047 are done. `make check` passes: 1568 frontend tests, all Go packages, `wails build`. Left: T048 and T049.

Defaults:

- default (D113): `HistoryTab.svelte` has no change. The only restore control is in the preview banner.
- default (D113): After a restore, the focus goes to the essay.
- default (D113): If a restore fails with `conflict` or `storage_full`, the History tab opens and shows the save-failed banner. Other errors show in the app banner.
- default (D113): The "Replace all" failure banner is in the find bar, under the replace row. It has a close button. The next try removes it.
- default (D113): If the writer changes the find or replace text during the version save, "Replace all" replaces nothing.
- default (D113): "Replace all" is disabled during a version save.

User review items:

- Read the new Arabic text `find.replaceNotSaved` in `ar.json`.
- Look at the failure banner in the window. It lies over the essay text.

Notes for T048 and T049:

- `stores/sheet.ts` `reopen` sets `current` to null, then to the restored essay. The `reopens` count gives a new editor.

### Checkpoint phase 6b, part 2 (2026-12-26)

Result: T048 and T049 are done. Phase 6b is complete. `make check` passes: 1568 frontend tests, all Go packages, `wails build`. Next: phase 7.

Window check: 800x600, `en` and `ar`, light and dark. States: `71-find-replace`, `73-history-list`, `76-history-preview`, `77-history-restore-dialog`, `78-replace-not-saved`.

Defect fixed: in an `en` interface, the date of an unnamed version of an `ar` essay was at the right side. It now follows the interface direction (`VersionRow.svelte`, test in `HistoryTab.test.ts`).

Defaults:

- default (D113): `78-replace-not-saved` makes the failure with a locked library file. Next free capture state: 79.
- default (D113): The History list does not mark the previewed row. `contracts/screens.md` does not ask for a mark.

User review list:

- The danger banner of "Replace all" covers two to three lines of the essay until the writer closes it.
- The window shows the Arabic text `find.replaceNotSaved` on two lines, with no cut. Read its words.
- The History list does not mark the previewed row. The preview banner gives the name and date.

### Checkpoint phase 7, part 1 (2026-12-26)

T050 to T053 are done. `make check` passes, with 1568 frontend tests. Next: T054.

Notes for T054 to T056:

- `search.New()` makes the service in `service.go`. `Query` waits for `s.ready`. No `Attach` exists yet.
- `Attach` sets `s.store` and closes `s.ready`. The start-up job and `OnSave` can call `reindexStale(st)` and `Reindex(tx, id)` in `index.go`.
- The tests are in package `search`. `newFixture` in `index_test.go` does not attach a search service. `f.service()` in `query_test.go` makes one.
- `tick()` passes 2 ms before an edit, because the stale rule uses milliseconds.

Defaults:

- default (D113): `indexed_at` is the later of `sheets.updated_at` and the newest note time. A note save does not change the sheet. Without this, such a sheet stays stale. `data-model.md` now says this.
- default (D113): `Extract` takes `[]NoteText` (id and plain text), not `notes.Note`.
- default (D113): A quote with no end holds the rest of the query. Only `"` is a quote.
- default (D113): `ParseQuery` removes direction controls from the query.
- default (D113): A title match is a match of any term in the title.
- default (D113): The 40 characters of a snippet do not count the combining marks.

### Checkpoint phase 7, part 2 (2026-12-26)

T054 to T057 are done. Phase 7 is complete. `make check` passes, with 1577 frontend tests. Next: T058.

Speed (SC-006), 1,000 essays of 1,000 words: each query takes less than 100 ms. The first index takes 6.5 s. The plan fallback is not necessary.

Notes for T058 and later:

- `stores/search.ts` has `query`, `response`, `searching`, and `searchLibrary(text)`. A blank text clears the results.
- `searching` is true during the start-up index job too. `Query` waits for that job.
- `response` keeps the old results while a new query runs.
- A text of diacritics only gives an answer with total 0.
- The speed test has the build tag `!race`.

Defaults:

- default (D113): The speed test uses essays of 1,000 words. `tools/samplelib` uses 200 words.
- default (D113): If a save fails before a query, the query runs on the saved text.
- default (D113): A failed query removes the old results and shows the error.
- default (D113): The idle delay starts again at each save of the same sheet.

### Checkpoint phase 8, part 1 (2026-12-26)

T058 to T061 are done. `make check` passes, with 1591 frontend tests. Next: T062. No window check ran yet (T064).

Notes for T062 to T064:

- `openResult(result, place)` in `stores/search.ts` opens the essay. Add the other place kinds after the title and topic case.
- `openResult` closes the preview and sets the editor mode to `write` before it opens the essay.
- `openedPlace` marks the opened row with `aria-current`. The search state stays in `stores/search.ts`.
- `search/snippet.ts` makes the line of a place row. `BidiText` has a `mark` prop for the match fill.
- T064 must check the snippet line, the match fill, and the ellipsis in the 800x600 window, in `en` and `ar`.

Defaults:

- default (D113): A place row shows at most 20 characters before the match, after "…". A longer start can hide the match.
- default (D113): A topic result has the label "Topic". The new key is `search.place.topic`.
- default (D113): An essay at the top level shows "Top level" as its group.
- default (D113): The close button keeps the search text. The next open runs the same query again.
- default (D113): `ArrowUp` on the first row and `Escape` in the list go to the search field.
- default (D113): After the search closes, the focus goes to the search button.
- default (D113): `Ctrl+F` in the sheet list goes to the search field while the search shows.
- default (D113): "Preparing search…" shows only if the first answer takes more than 200 ms.

User review list:

- Read the Arabic word "السؤال" of `search.place.topic`.
- Read the cut start of a snippet ("…") in the place rows.

### Checkpoint phase 8 part 2 and phase 9a start (2026-12-26)

T062, T063, T065, and T066 are done. `go test ./...` and `make check` pass, with 1675 frontend tests. Next: T064 (window check, own agent), then T067.

SC-002: all searches of both sets pass (find: 74 tests; library search: `TestSC002`). No code fix was necessary.

Notes for T064:

- A block or footnote result opens the find bar through `openFindAt` in `stores/ui.ts`.
- Check the footnote popover, the method pane tabs, and the find bar after a result, in `en` and `ar`.

Defaults:

- default (D113): A footnote result also opens the find bar. The find marks show the match in the popover (R21).
- default (D113): The options of a result stay while the find bar is open. The saved options return when the bar closes.
- default (D113): A click on an option saves only that option.
- default (D113): A block result makes the first text match of the block current, before a footnote match.
- default (D113): In a narrow window, a method result covers the result list. The close of the method pane shows the list again.

User review list:

- A search result can open the find bar with "Match case" off and "Ignore diacritics" on, against the saved options.

### Checkpoint phase 8 window check and contract docs (2026-12-26)

T064, T067, and T068 are done. Phase 8 is complete. `make check` passes, with 1675 frontend tests. Next: T069 (it needs the user's approval for `nmcli networking off`).

Window check: 800x600, `en` and `ar` interfaces and essays, light and dark. States: `79-search-start`, `80-search-results`, `81-search-empty`, and `82` to `87` (`search-open-title`, `text`, `footnote`, `outline`, `note`, `set-aside`). Next free capture state: 88.

Images: `/tmp/claude-1000/s/029897560752/scratchpad/003/final/`.

Defects fixed:

- The end ellipsis cut the match in the place rows. A row now shows at most 12 characters before the match.
- A long essay name hid the group name. The group name now keeps up to 80 px (`ResultRow.svelte`).

Defaults:

- default (D113): The 12 characters replace the 20 of phase 8 part 1.
- default (D113): States 79 and 82 to 87 are extra to the two states of T064.
- default (D113): The `search-results` query is "shade" or "الظل". Each essay quotes the other language, so no new seed text is necessary.
- default (D113): T067 added only shortcuts. `docs/design/tokens.md` and `icons.md` had the 003 entries already.

User review list:

- In the `ar` interface, the pane title "البحث في كل المقالات" is cut at 800x600.
- In a narrow pane, the essay name in a result head shows only two or three words.

### Checkpoint phase 9 tests and speed (2026-12-27)

T069 and T071 are done. T070 is not part of this run.

Tests: `make check` passes, with 1675 frontend tests. `go test -count=1 ./...` passes: 147 tests and 66 subtests pass, and 2 crash helpers skip. `TestRestoreCrash`, `TestSpeed` (history and search), and `TestFilterSpeed` pass.

Network search: the added lines of 003 have no network call. The only URLs are `example.com` links in test data.

Open manual check (SC-008): run the full window check with `nmcli networking off`. The user did not approve this command.

SC-003 and SC-005 in the window: 1280x800, Xephyr :97, release build, 1,000 essays, one 20,000-word essay with 100 versions. The load average was 3 to 5, because another agent ran at the same time.

| Measure | `en` essay | `ar` essay |
| --- | --- | --- |
| History list shows | 0.14 to 0.33 s | 0.15 to 0.37 s |
| Preview shows | 0.6 to 0.9 s | 1.2 to 1.7 s |
| Restore shows | 1.2 s | 1.8 s |
| Version stored after Enter | 0.04 s | 0.04 to 0.09 s |
| New version row shows | 1.3 s | 1.3 s |
| Typing, History open: median / p95 / max (80 keys) | 63 / 86 / 122 ms | 77 / 109 / 140 ms |
| Typing, pane closed: median / p95 / max (80 keys) | 56 / 76 / 104 ms | 57 / 81 / 104 ms |

- The times stop at the last change of the picture. They do not include the fade of the scrollbar.
- One earlier `en` run with History open gave a median of 139 ms. Two later runs gave 62 and 63 ms.
- `tools/samplelib` has a new `-versions` flag for this library.

Defaults:

- default (D113): T069 is ticked. The task permits the network search when the user does not approve `nmcli`.
- default (D113): T071 is ticked. It records the typing result below, and no app code changed.
- default (D113): A save of a named version passes SC-003. The script does the whole flow in 2 s, with its own waits.

User review list:

- SC-005 typing is not a clean pass in the `ar` essay with History open: p95 is 97 to 112 ms. 002 had the same limit with its pane open (100 to 136 ms in Xephyr with software rendering).
- Do the network-off window check.


### Checkpoint phase 9b, part 1 (2026-12-27)

T070 is part done. No app code changed. T070 and T072 stay open.

- Done with keyboard only: US1 steps 1 to 8 pass with `en` and `ar` essays, in the `en` interface (light, 1100x720) and the `ar` interface (dark, 800x600). US2 steps 1 to 8 pass with both essays in the `en` interface, light. Preview shows the outline, notes, and set-aside material of the version.
- Next: check this possible defect. In a preview, `F6` stays on the method pane tab and does not go to the preview editor. `focusInto` in `frontend/src/lib/stores/ui.ts` selects the first `.essay-editor:not([hidden])`, which can be the hidden live editor. Write the test first.
- Next: read the sentence versions in a preview (US2 step 4, FR-017). The walk did not reach the preview editor.
- Next: US2 in the `ar` interface and in the dark theme. US3 steps 1 to 8 in both interfaces. Look at the images of the `ar` interface. Then `make check` and T072.
- Walk scripts: `/tmp/claude-1000/s/029897560752/scratchpad/003/t070/w/`. Run `python3 -u drive.py` in the background (display `:97`), then send code to `run.py` on stdin. Load `lib.py`, `us1.py`, `us2.py`, `us2b.py`, `us2s.py`. The `walk.go` seed overlay has the US3 words.
- default (D113): The walk makes its essays with a seed overlay. Step 3 of US2 changes the database while the app is closed.

### Checkpoint phase 9b, part 2 (2026-12-27)

T070 and T072 are done. `make check` passes: svelte-check 0 errors, 104 test files, 1677 tests.

- Walk results: US1 steps 1 to 8, US2 steps 1 to 8, and US3 steps 1 to 8 pass with `en` and `ar` essays. The walk used the `en` interface (light) and the `ar` interface (dark, 800x600), by keyboard. US3 step 6 also passes at 1280x780.
- Defect fixed: in a preview, `F6` chose the hidden live editor. A view-only essay also had no `tabindex`, so it could not take the focus.
- Defect fixed: view-only sentence versions and note text could not take the focus (FR-034).
- Walk seed fix: the outline item id in `walk.go` was not valid, so the backend dropped the item. This was not an app defect.
- Defaults: the plan defaults D1 to D13 stay open. See the table "Defaults for the user to check" above.
- default (D113): In a window that is too narrow for both panes, the method pane covers the search results after a result opens. `Mod-0` shows the results again (005 behavior).
- default (D113): The find bar of an earlier text result stays open when a note result opens.
- For user review: the two defaults above. In the narrow `ar` interface, long essay names in the results are cut short next to the group name.

## Merge of main into 003 (2026-12-27)

Main held 002, 005, and 006 (`f8eb84c`). Both features keep their behavior.

Resolved points:

- The method pane has five tabs: Guide, Outline, Notes, Set aside, History. During a rebuild, only Guide is on.
- `ConfirmDialog` keeps the 006 prop `variant`. The 003 prop `confirmVariant` is gone.
- `App.svelte` uses `lib/method/modes.ts` for Rewrite and Reorder. Rewrite also works on a preview.
- The History tab test of 003 is now in `MethodPane.history.test.ts`.
- Schema: `0003_guide.sql`, then `0004_history_search.sql`. The store tests expect version 4.
- A library that a 003-only build opened at version 4 now gets `0003_guide.sql`. See the fixes below.
- Capture states did not clash. 003 keeps 70-87, and 006 keeps 52-69 and 90-93.
- The keys did not clash. The shortcut list shows `find`, `history`, and then `guide`.

Choices, each a default (D113):

- The Guide tab closes a preview, because the guide works on the essay. default (D113)
- A rebuild closes a preview, and it hides the find bar and its top bar button. default (D113)
- In phase `outline`, the library search is off (006 FR-029). See the fixes below. default (D113)
- `App.test.ts` has the project style again (single quotes). Other 003 files with double quotes stay. default (D113)

Checks: `make check` passes (1986 frontend tests, all Go packages). The capture states 54, 67, 73, and 76 pass in en and ar.

### Fixes after the merge (2026-12-27)

- In phase `outline`, the search button is disabled and `Ctrl+Shift+F` does nothing. An open search closes. default (D113)
- A test now covers the rebuild that closes a preview and hides the find bar and its button.
- The runner applies `0003_guide.sql` to a version 4 library that has no `guides` table. default (D113)

For user review: the sheet list rows still show an essay excerpt during a rebuild. 006 has the same behavior on main.
