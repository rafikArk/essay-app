# Research: essayApp Find, History, and Search (003)

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Each entry gives the decision, the reason, and the rejected options with the reason for each.
Evidence comes from the 001 code on this branch, the 001 plan and data model, the 002 data model and contracts (branch `002-method-tools`), the 005 contracts (branch `005-design-ux`), and the 006 data model (branch `006-guided-mode`).

---

## R1. Where find runs

**Decision**: Find and replace run in the frontend, over the ProseMirror document of the open editor. Code: `frontend/src/lib/find/`.

**Reason**: The editor holds the live document, the undo history, and the marks. A replace must be one ProseMirror transaction, so one undo reverses it (FR-009). Matches must update as the writer types (FR-004). Go sees the document only after the saver commits it.

**Rejected**:
- Find in Go over `doc_json`. Matches then lag the editor by up to 1.5 s, and a replace needs a second undo system.
- The browser `window.find`. It cannot fold diacritics, cannot replace, and does not see footnote text in node attributes.

## R2. The fold rule for find and library search

**Decision**: 003 adds one new fold rule, `FoldSearch`, in Go (`internal/textfold`) and in TypeScript (`frontend/src/lib/text/fold.ts`). Shared vectors in `testdata/text/fold-search.json` keep the two equal. The rule has three steps per character cluster (a base character and its following Arabic marks):

1. Compose an alef, waw, yeh, heh, or yeh barree with a following madda (U+0653), hamza above (U+0654), or hamza below (U+0655) into the precomposed letter (8 pairs, fixed table).
2. If "ignore diacritics" is on, remove U+064B to U+0652, U+0656 to U+065F, U+0670, and U+0640 (tatweel). U+0653 to U+0655 stay, because a hamza or madda is part of the letter (spec Assumptions).
3. If "match case" is off, apply the 001 case rule: upper case, then lower case, one code point to one code point.

Library search always uses steps 1, 2, and 3. Find uses step 1 always, and steps 2 and 3 by the options (FR-005, FR-006).

**Reason**: The 001 `textfold.Fold` removes U+064B to U+065F. That range includes U+0653 to U+0655. A decomposed `أ` (alef plus hamza above) then matches a plain alef, which breaks the spec assumption and the default of open question 2. The fixed table gives the same result in Go and in JavaScript with no Unicode library.

**Rejected**:
- Reuse the 001 `Fold`. It breaks the hamza rule for decomposed text.
- Change the 001 `Fold`. The stored `sheets.name_fold` values then differ from new values until each sheet saves again. A SQL migration cannot run Go code to fold the names again.
- Full NFC with `golang.org/x/text/unicode/norm` and `String.normalize`. It adds a direct dependency in Go. Go and the WebKit ICU can use different Unicode versions, so the shared vectors can fail on one side.

## R3. Offset map for find

**Decision**: `foldMap(text, options)` returns the folded string and an array that maps each folded code unit to the start of its source cluster, plus the cluster ends. A match end always extends to the end of its last cluster.

**Reason**: The decorations and the replace need document positions. Cluster mapping gives the edge case "diacritics on the last letter" with no extra rule: the mark and the replacement include them.

**Rejected**: Fold the whole block and search with a regular expression that allows optional marks between letters. Spec Out of Scope excludes patterns for the writer, and the expression grows with each option.

## R4. The text that find searches

**Decision**: Find walks each textblock of the body (paragraph and heading, also inside lists, checklists, and blockquotes). Each textblock gives one search string. A `hardBreak` gives `\n`, and the search field holds one line, so no match crosses it. A `footnote` atom inside a textblock gives no characters, so a match can contain a footnote marker. Each footnote `text` attribute gives its own search string. The title and the topic are not searched (FR-002).

**Reason**: FR-004 forbids a match across two blocks. The spec edge case "a replacement removes a footnote marker inside the match" needs matches that contain a marker.

**Rejected**: One string for the whole document with block separators. Each edit then rebuilds the whole string. The per-node cache of R5 rebuilds only changed blocks.

## R5. Find speed (SC-001)

**Decision**: A `WeakMap<ProseNode, FoldedBlock>` caches the folded text of each textblock and footnote, per option set. ProseMirror reuses unchanged nodes, so an edit refolds only the changed blocks. The match list updates at most every 100 ms while the writer types. Decorations come from one `DecorationSet` that maps through each transaction.

**Reason**: 002 uses the same cache for sentences (002 research R7). A 20,000-word essay has about 400 blocks. A full fold of all blocks takes less than 50 ms in Vitest samples of this size.

**Rejected**: A new search on each key press with no cache. It spends the 100 ms typing budget (001 SC-005) on large essays.

## R6. Replace rules

**Decision**:
- Replace current: one transaction. The new text takes the marks of the first character of the match (spec edge case). Footnote atoms inside the match move to the end of the new text, in their order. The next match becomes current.
- Replace all: compute all matches first, then replace from the last to the first in one transaction. Each original match changes once, also when the replacement contains the search text. One undo reverses it (FR-009).
- A match in a footnote changes the `text` attribute of that footnote with `setNodeMarkup`. Footnote text has no marks.
- An empty replacement deletes the match. Footnote atoms inside it stay.
- The replacement text goes in exactly as typed (FR-010). Smart quotes and dashes do not change it, because the input rules run only on typed text.

**Reason**: The marks of the first character keep links, foreign-term marks, and the 002 `sentenceRef` mark on the new text. The body holds the chosen sentence version (002 research R5), so a body edit is a direct edit of the chosen version only (FR-011). `attrs.versions`, notes, and set-aside material stay unchanged.

**Rejected**:
- Keep the marks of each source character position by position. The old and new texts have different lengths, so the result is arbitrary.
- Replace all as one transaction per match. Undo then needs many steps.

## R7. Replace all and the automatic version

**Decision**: "Replace all" shows the count in its label ("Replace all (10)"). A click flushes the saver, calls `History.Save` with origin `before_replace_all`, and replaces only after that call succeeds. A failed save shows the error and replaces nothing (spec edge case "full disk").

**Reason**: FR-008 needs the count before the replace. FR-020 needs a version before it. The undo step and the automatic version both give a way back, so a dialog adds no safety.

**Rejected**: A confirmation dialog with the count. It adds one more step to a frequent action. Plan decision D4 keeps this open for the user.

## R8. Where find shows

**Decision**: A find bar at the top of the editor pane, under the editor top bar, at `--size-bar` height (two rows with replace). It covers the top of the text and does not move it. It uses the 005 text field, icon button, and toggle button. Find with replace adds the second row.

**Reason**: The writer keeps the text in view while the bar is open. The 005 height budget at 800x600 keeps at least 12 lines (`en`) and 10 lines (`ar`) with no banner. The find bar takes 44 px, the same as a banner, so the banner budget applies (at least 10 and 9 lines).

**Rejected**:
- A dialog. It blocks the text and the scroll to each match.
- A popover at the inline-end. It covers the text column at 800 px, where the column holds about 40 characters (005 Q1).
- The method pane. Find is an action on the text, and 005 puts text actions in the editor top bar area.

## R9. Find in Rewrite and Reorder

**Decision**: `Ctrl+F` and `Ctrl+H` in Rewrite or Reorder close the mode first, then open the find bar over the essay column. The restore does the same (spec edge case).

**Reason**: Rewrite and Reorder replace the essay column (002 screens). The find bar needs the essay column for the marks.

**Rejected**: Find inside the Rewrite version list. Spec FR-002 limits find to the body, and versions other than the chosen one are not body text.

## R10. Storage of essay versions

**Decision**: One table `essay_versions` with a frozen copy of the sheet columns (`title`, `topic`, `lang`, `doc_json`, `word_target`, `word_count`, `char_count`) and the notes rows as JSON text (`notes_json`). Plain text columns, no compression. Go copies the data with `INSERT ... SELECT` in one transaction.

**Reason**: 002 keeps the outline, section colors, paragraph links, sentence versions, and set-aside material in `doc_json` (002 data model). Notes and the word target are the only 002 data outside it. One row then holds all data of FR-013 and FR-014. 006 stores its rebuild copies the same way (006 `rebuilds`), so the library has one style. The table name avoids the word "versions" alone, because 002 uses it for sentence versions (`attrs.versions`).

**Rejected**:
- gzip of the snapshot. It saves about 80% of the space, but the rows are no longer readable in a SQLite tool, and the list does not read `doc_json`, so speed does not change. Revisit when a real library passes 500 MB.
- Deltas between versions. Each restore and preview then needs a chain of patches, and one damaged row breaks all later versions.
- A separate `version_notes` table. The notes of a version never change (FR-015), so JSON text is enough, and the copy stays one row.
- The 001 data model guess (`versions` with `doc_json`, `title`, `topic`, `lang`). It misses the notes and the word target.

## R11. The version must equal what the writer sees

**Decision**: `History.Save` and `History.Restore` take `baseRevision`. Go returns `conflict` when it is stale. The frontend flushes the 001 saver and each 002 note saver first, then calls with the current revision.

**Reason**: The saver can hold up to 1.5 s of edits. A version without them is not the state the writer saved.

**Rejected**: Send the document with the call. It duplicates the 001 save path and its sanitizing.

## R12. Restore in one transaction (FR-018, FR-019, FR-021, SC-007)

**Decision**: `History.Restore` runs one SQLite transaction:

1. Read the sheet. Return `read_only` if it is in the trash, and `conflict` if `baseRevision` is stale.
2. Insert an automatic version with origin `before_restore` from the current sheet and notes.
3. Update `title`, `topic`, `lang`, `doc_json` (through `doc.Sanitize` again), `plain_text`, `excerpt`, `name_fold`, `word_target`, `word_count`, `char_count`, `revision + 1`, and `updated_at`.
4. Delete the notes of the sheet. Insert the notes of the version with new ids.
5. Commit. Then call the 001 `OnSave` listeners and emit `library:changed`.

`group_id`, `starred`, `trashed_at`, `created_at`, the version list, the `guides` row, and the `rebuilds` rows do not change (FR-021, FR-024).

**Reason**: WAL with `synchronous=FULL` makes the transaction atomic. A forced stop leaves either the old state with no automatic version, or the new state with it (SC-007). `doc.Sanitize` again keeps old versions valid when a later feature changes the sanitizer.

**Rejected**: Restore through `SaveContent` and the notes service. It takes many transactions, so a stop can leave a half-restored essay.

## R13. Version format number

**Decision**: Each row has `format INTEGER NOT NULL`. 003 writes 1. A later feature that adds method data outside `doc_json` raises it. A restore of a lower format leaves the new data empty, and the automatic version keeps it (spec edge case).

**Reason**: The restore then knows which data a version has, with no guess from missing JSON keys.

**Rejected**: No format number. A future column with a default value cannot tell "empty" from "not saved".

## R14. Preview

**Decision**: Preview opens the version in place of the essay column, as a view-only "version source". It uses the 001 view-only editor and the 002 view-only tools (002 spec: "The essay is in the trash. All tools are view-only"). The method pane tabs read the outline, the sentence versions, the notes, and the set-aside material of the version. An info banner names the version and has "Restore" (primary) and "Close preview" (secondary). The direction and fonts follow the `lang` of the version (spec edge case).

**Reason**: The trash already gives a full view-only path for the editor and the 002 tools. The preview reuses it with a different data source, so the writer can read and copy all items (FR-017).

**Rejected**:
- A dialog with the plain text. It loses formatting, direction rules, the outline, and the notes.
- A second window. Wails v2 has one window, and the 001 lock allows one instance.

## R15. Where the history shows

**Decision**: A "History" tab in the 002 method pane, after "Set aside". The tab has a "Save version" button and the version list. `Mod-5` shows or hides the tab.

**Reason**: The method pane holds the data of the open essay, and 006 adds its Guide tab there with `Mod-4`. The history is data of the open essay. The 002 narrow-window rule then also applies to the history.

**Rejected**:
- A dialog. The writer cannot preview and compare the list with the text at the same time.
- A fourth pane. 005 fixes three panes and the 800x600 budget.
- The sheet list pane. It lists essays, not data of one essay.

## R16. The save version shortcut

**Decision**: `Ctrl+S` opens the "Save version" popover with the name field. `Enter` saves. `Escape` closes with no version.

**Reason**: Many writers press `Ctrl+S` from habit. A popover makes each version a choice, so the history does not fill with versions that nobody named. Autosave already protects the text (spec Assumptions).

**Rejected**: `Ctrl+S` saves an unnamed version at once. Habit presses then make many versions, and the app never deletes versions on its own (FR-022).

## R17. Search index design

**Decision**: SQLite FTS5 with the `trigram` tokenizer over text that Go folds with `FoldSearch`.

- `search_rows`: one row per searchable place: title, topic, each top-level block, each footnote, each outline item, each set-aside entry, and each note. Columns `sheet_id` (FK with cascade), `kind`, `ref`, `pos`, `text` (original), and `fold`.
- `search_fts`: an external-content FTS5 table over `search_rows.fold`, kept in sync by three triggers.
- A query term of 3 or more characters uses `MATCH`. A shorter term uses `instr(fold, term)` on the rows of the candidate essays.

**Reason**: FR-027 needs matches inside words, so a word with an attached Arabic prefix (`والكتاب`) matches `كتاب`. The `unicode61` tokenizer matches only word starts. `trigram` matches any part of a word. SQLite 3.49.0 in `modernc.org/sqlite` v1.36.0 has FTS5 and `trigram`, and the 001 test `TestFTS5` proves FTS5 works. Rows per place give the "where" and the open target of FR-029 and FR-030. Pre-folded text makes Go the only folding code.

**Rejected**:
- `unicode61` with prefix queries. It misses Arabic words with attached prefixes.
- No index, with `instr` over all text. It is simple, but 1,000 long essays give more than 100 MB to scan, which can pass the 1 s limit of SC-006.
- A contentless FTS5 table with `contentless_delete`. The `instr` fallback and the snippets need the folded text, so the text must be stored anyway.
- An index in the frontend. It must load all essays into the webview.

## R18. Keeping the index current (FR-031)

**Decision**: A pull model with a stale check. `search_sheets` holds, per sheet, `indexed_at` and `note_count`. A sheet is stale when it has no row, when `sheets.updated_at > indexed_at`, when a note has `updated_at > indexed_at`, or when the note count differs. `Search.Query` reindexes all stale sheets first, in one transaction each. The 001 `OnSave` listener also reindexes the saved sheet after 1 s with no save, in a goroutine, so a query rarely waits. At start, a background job indexes all stale sheets. A query waits for that job.

**Reason**: The stale check catches edits from all paths: `SaveContent`, `UpdateMeta`, restore, duplicate, the 002 notes service, and a crash before an index update. It needs no new hook in 001 or 002 code. 001 updates `updated_at` on each content and meta edit. A note delete changes the count.

**Rejected**:
- Push hooks only. `UpdateMeta` does not call `OnSave`, and the 002 notes service has no change hook, so 003 must change both. A crash between the commit and the hook also leaves a stale row with no way to find it.
- Index inside the 001 save transaction. It adds 20 to 100 ms to each save of a long essay and couples 001 to 003.

## R19. Query parsing and results

**Decision**:
- Split the text on white space. Text in double quotes is one term. Each term goes through `FoldSearch`. Empty terms (for example only diacritics) are dropped. No term gives no result (spec edge case).
- An essay matches when each term matches at least one of its rows (FR-028).
- Trashed essays never show (FR-026). The query joins `sheets` with `trashed_at IS NULL`.
- Order: essays with a title match first, then by `updated_at` descending (FR-029).
- Each result has up to 3 places, in the order title, topic, blocks in document order, footnotes, outline items, notes, set-aside material. The result counts the other places.
- At most 200 essays. The response gives the total count.
- Snippet: Go maps the first term back to the original text with the offset map of R3 and returns about 40 characters on each side, cut at a space.

**Reason**: One row per essay matches US3 scenario 1. Three places let the writer pick the right one. The 200 limit keeps the payload small. The writer adds a word to narrow the search.

**Rejected**:
- One row per place. A common word then fills the list with one essay.
- FTS5 `snippet()`. It works on the folded text, so the snippet shows text with no diacritics and with changed case.

## R20. Library search place in the interface

**Decision**: The `search` icon button in the sheet list pane header opens "Search all essays" in that pane. A search field replaces the name filter, and the results replace the list. `Escape` in the empty field, or the `close` button, returns to the list. Results stay while the writer opens them (FR-030). `Ctrl+Shift+F` opens the search and shows the sheet list pane if it is hidden.

**Reason**: The sheet list pane lists essays, and the results are essays. 005 puts pane actions in the pane header. The writer opens a result and the list stays next to the editor, so "go back" is one click.

**Rejected**:
- A new mode of the name filter field. One field with two meanings confuses the writer about what it searches.
- A dialog. The results then hide when the essay opens, and "go back" needs a second open.

## R21. Opening a result at the place (FR-030)

**Decision**:

| Place | Action |
|---|---|
| Title, topic | Open the essay. Focus the title or topic field and select the match. |
| Block | Open the essay. Open the find bar with the matched term, ignore diacritics on, match case off. Make the first match in that block current. |
| Footnote | Open the essay. Open the footnote popover with the match marked. |
| Outline item, note, set-aside entry | Open the essay, then the method pane tab, then select the item and scroll to it. |

**Reason**: The find bar marks the match with the same rule as the search, and the writer can go on to the next match.

**Rejected**: Scroll to the block with no mark. The writer must then find the word again.

## R22. Find options storage

**Decision**: Two settings keys, `find.matchCase` (default `false`) and `find.ignoreDiacritics` (default `true`). They apply to all essays (FR-007).

**Reason**: 001 settings already store app-wide choices with a key prefix.

**Rejected**: Options per essay. A writer expects the same find options everywhere.

## R23. Keys

**Decision**: [contracts/ui-shortcuts.md](contracts/ui-shortcuts.md). Summary: `Ctrl+F` find and `Ctrl+H` replace when the focus is in the editor pane or the method pane. `Ctrl+Shift+F` library search. `Ctrl+S` save version popover. `Mod-5` History tab. `Enter`, `Shift+Enter`, `F3`, and `Shift+F3` for the next and previous match.

**Reason**: The checks against 001, 002, 005, and 006:
- 001 binds `Mod-F` in the sheet list to the name filter. That meaning stays. `Ctrl+F` opens find only in the editor pane and the method pane.
- `Ctrl+H`, `Ctrl+Shift+F`, `Ctrl+S`, and `Mod-5` are free in 001, 002, 005, and 006.
- 006 binds `Mod-Shift-G`, so the next and previous match do not use `Mod-G` and `Mod-Shift-G`.
- 001 binds `Mod-Shift-H` to highlight, so the history does not use it.

**Rejected**:
- `Ctrl+G` and `Ctrl+Shift+G` for next and previous. `Ctrl+Shift+G` is the 006 guide key.
- `Mod-Shift-H` for history. It is the 001 highlight key.
- `Ctrl+Alt+H`. Five 002 keys already use `Mod-Alt`, and digits match the 002 and 006 tab keys.

## R24. Trash, duplicate, and delete

**Decision**: A trashed essay keeps its history. `History.List` and `History.Get` work. `Save`, `Rename`, `Delete`, and `Restore` return `read_only` (spec edge case "the history is view-only"). `DeleteForever` removes the versions through `ON DELETE CASCADE`. `Duplicate` copies no versions, so 003 registers no `OnDuplicate` hook (FR-023).

**Reason**: The cascade needs no 001 code change. 001 already sets `foreign_keys(ON)`.

**Rejected**: Allow rename and delete in the trash. The spec makes the history view-only there.

## R25. Undo after a restore

**Decision**: After a restore, the frontend loads the sheet and creates a new editor state, so the undo history is empty. The frontend runs the same path as a sheet open. 002 notes reload. 006 then runs its own open check.

**Reason**: Spec Assumptions: a restore clears the undo history, and the automatic version is the way back. The 001 editor already drops the history when another sheet opens.

**Rejected**: Restore as one undoable editor transaction. The notes and the word target live outside the editor history, so one undo cannot reverse them.

## R26. Migration number

**Decision**: One migration, `internal/store/migrations/000N_history_search.sql`. N is the next free number when 003 is implemented. This is the 006 rule (006 research R14).

**Reason**: `internal/store/migrate.go` applies each file with a number higher than `PRAGMA user_version`. A fixed number can be lower than a merged one and never run.

**Rejected**: The fixed `0003` of the 001 plan. 006 or 004 can merge first.
